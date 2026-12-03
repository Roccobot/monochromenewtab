// Exercise the real extension scripts against the browser API and DOM boundaries.
// Author: Rocco Casadei, a.k.a. Roccobot
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const source = name => readFileSync(join(__dirname, '../extension', name), 'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));

function fixture(namespace) {
  const cache = new Map([['colors', JSON.stringify({ light: '#112233', dark: '#445566' })]]);
  const styles = new Map();
  const writes = [];
  let resolveStorage;
  let storageListener;
  let installListener;
  let opened = 0;
  const api = {
    runtime: {
      getManifest: () => ({ version_name: '1.10', ...(namespace === 'browser'
        ? { browser_specific_settings: { gecko: { id: '@monochromenewtab.roccobot' } } } : {}) }),
      onInstalled: { addListener: listener => { installListener = listener; } },
      openOptionsPage: () => { opened++; },
    },
    storage: {
      local: {
        get: () => new Promise(resolve => { resolveStorage = resolve; }),
        set: async value => { writes.push(value.colors); },
        remove: async key => { writes.push(key); },
      },
      onChanged: { addListener: listener => { storageListener = listener; } },
    },
  };
  const element = () => ({ hidden: true, textContent: '', value: '', dataset: {},
    handlers: {}, addEventListener(type, handler) { this.handlers[type] = handler; },
    removeAttribute() {}, setAttribute() {},
  });
  const rows = Object.fromEntries(['light', 'dark'].map(mode => {
    const fields = Object.fromEntries(['input[type="color"]', 'input[type="text"]', '.eyedropper']
      .map(selector => [selector, element()]));
    return [mode, { querySelector: selector => fields[selector] }];
  }));
  const ids = Object.fromEntries(['status', 'version', 'reset', 'eyedropper-hint'].map(id => [id, element()]));
  const panels = ['chromium', 'chromium', 'firefox'].map(browser => ({ hidden: false, dataset: { browser } }));
  const context = vm.createContext({ [namespace]: api,
    ...(namespace === 'browser' ? { chrome: { storage: { local: { get() { throw Error('Wrong API namespace'); } } } } } : {}),
    document: {
      documentElement: { style: { setProperty: (key, value) => styles.set(key, value) } },
      getElementById: id => ids[id],
      querySelector: selector => rows[selector.includes('light') ? 'light' : 'dark'],
      querySelectorAll: () => panels,
    },
    localStorage: {
      getItem: key => cache.get(key) ?? null,
      setItem: (key, value) => cache.set(key, value),
      removeItem: key => cache.delete(key),
    },
    window: {},
  });
  return { context, cache, styles, writes, ids, rows, panels,
    resolve: value => resolveStorage(value),
    change: (changes, area) => storageListener(changes, area),
    install: reason => installListener({ reason }),
    opened: () => opened,
  };
}

for (const namespace of ['browser', 'chrome']) {
  test(`${namespace}: immediate color, storage update, save and reset`, async () => {
    const f = fixture(namespace);
    vm.runInContext(source('colors.js'), f.context);
    assert.equal(f.styles.get('--light'), '#112233');
    assert.equal(f.styles.get('--dark'), '#445566');
    f.resolve({ colors: { light: '#abcdef', dark: '#123456' } });
    await flush();
    assert.equal(f.styles.get('--light'), '#abcdef');
    assert.equal(JSON.parse(f.cache.get('colors')).dark, '#123456');
    f.change({ colors: { newValue: { light: '#ffffff', dark: '#000000' } } }, 'local');
    assert.equal(f.styles.get('--dark'), '#000000');
    await vm.runInContext("Colors.save({ light: '#aabbcc', dark: '#ddeeff' })", f.context);
    assert.equal(f.writes[0].light, '#aabbcc');
    await vm.runInContext('Colors.save(null)', f.context);
    assert.equal(f.cache.has('colors'), false);
    f.change({ colors: {} }, 'local');
    assert.equal(f.styles.get('--light'), '#f6f6f6');
    assert.equal(f.styles.get('--dark'), '#0f0f0f');
    assert.equal(f.writes[1], 'colors');
  });

  test(`${namespace}: install opens options; updates do not`, () => {
    const f = fixture(namespace);
    vm.runInContext(source('background.js'), f.context);
    f.install('update');
    assert.equal(f.opened(), 0);
    f.install('install');
    assert.equal(f.opened(), 1);
  });

  test(`${namespace}: options use matching instructions and work without EyeDropper`, async () => {
    const f = fixture(namespace);
    vm.runInContext(source('colors.js'), f.context);
    f.resolve({});
    await flush();
    vm.runInContext(source('options.js'), f.context);
    f.resolve({});
    await flush();
    assert.deepEqual(f.panels.map(panel => panel.hidden), namespace === 'browser'
      ? [true, true, false] : [false, false, true]);
    assert.equal(f.ids.version.textContent, '1.10');
    assert.equal(f.ids['eyedropper-hint'].hidden, true);
    const input = f.rows.light.querySelector('input[type="color"]');
    await input.handlers.input({ target: { value: '#AABBCC' } });
    await flush();
    assert.equal(f.writes[0].light, '#aabbcc');
    await f.ids.reset.handlers.click();
    assert.equal(f.writes[1], 'colors');
  });
}
