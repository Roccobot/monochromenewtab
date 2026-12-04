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
  const storageListeners = [];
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
      onChanged: { addListener: listener => { storageListeners.push(listener); } },
    },
  };
  const element = () => ({ hidden: true, textContent: '', value: '', dataset: {},
    handlers: {}, addEventListener(type, handler) { this.handlers[type] = handler; },
    removeAttribute() {}, setAttribute() {},
  });
  const rows = Object.fromEntries(['light', 'dark'].map(mode => {
    const fields = Object.fromEntries(['input[type="color"]', 'input[type="text"]', '.eyedropper',
      'select', '.gradient-fields', 'input[type="number"]',
      '.end-color input[type="color"]', '.end-color input[type="text"]', '.end-color .eyedropper']
      .map(selector => [selector, element()]));
    fields['.start-color input[type="color"]'] = fields['input[type="color"]'];
    fields['.start-color input[type="text"]'] = fields['input[type="text"]'];
    fields['.start-color .eyedropper'] = fields['.eyedropper'];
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
    change: (changes, area) => storageListeners.forEach(listener => listener(changes, area)),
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
    assert.equal(f.styles.get('--light'), namespace === 'browser'
      ? 'linear-gradient(96deg, #eae3f7, #f3e2de)' : '#f6f6f6');
    assert.equal(f.styles.get('--dark'), namespace === 'browser'
      ? 'linear-gradient(96deg, #2f2742, #432021)' : '#0f0f0f');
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
    assert.equal(f.writes[0].light.start, '#aabbcc');
    await f.ids.reset.handlers.click();
    assert.equal(f.writes[1], 'colors');
  });

  test(`${namespace}: gradients paint from cache and invalid data stays out of CSS`, async () => {
    const f = fixture(namespace);
    f.cache.set('colors', JSON.stringify({
      light: { type: 'gradient', start: '#EAE3F7', end: '#F3E2DE', angle: 45 },
      dark: '#445566',
    }));
    vm.runInContext(source('colors.js'), f.context);
    assert.equal(f.styles.get('--light'), 'linear-gradient(45deg, #eae3f7, #f3e2de)');
    assert.equal(f.styles.get('--dark'), '#445566');
    f.resolve({ colors: { light: '#112233', dark: '#445566' } });
    await flush();
    assert.equal(f.styles.get('--light'), '#112233');
    const invalid = { type: 'gradient', start: '#112233', end: 'red);url(https://example.com)', angle: 360 };
    f.change({ colors: { newValue: { light: invalid } } }, 'local');
    assert.equal(f.styles.get('--light'), namespace === 'browser'
      ? 'linear-gradient(96deg, #112233, #112233)' : 'linear-gradient(90deg, #112233, #112233)');
    for (const angle of [0, 90, 180, 270, 359]) {
      f.change({ colors: { newValue: { light: { ...invalid, end: '#ffffff', angle } } } }, 'local');
      assert.equal(f.styles.get('--light'), `linear-gradient(${angle}deg, #112233, #ffffff)`);
    }
  });

  test(`${namespace}: options save angle and both colors, preserve them when switching to solid`, async () => {
    const f = fixture(namespace);
    vm.runInContext(source('colors.js'), f.context);
    f.resolve({ colors: { light: '#112233', dark: '#445566' } });
    await flush();
    vm.runInContext(source('options.js'), f.context);
    f.resolve({ colors: { light: '#112233', dark: '#445566' } });
    await flush();
    const row = f.rows.light;
    const select = row.querySelector('select');
    await select.handlers.change({ target: { value: 'gradient' } });
    const end = row.querySelector('.end-color input[type="text"]');
    await end.handlers.input({ target: { value: '#AABBCC' } });
    const angle = row.querySelector('input[type="number"]');
    angle.value = '270';
    await angle.handlers.input({ target: angle });
    await angle.handlers.change({ target: angle });
    await flush();
    assert.equal(f.styles.get('--light'), 'linear-gradient(270deg, #112233, #aabbcc)');
    assert.equal(f.writes.at(-1).dark.start, '#445566');
    const count = f.writes.length;
    for (const value of ['', '360', 'NaN']) {
      angle.value = value;
      await angle.handlers.input({ target: angle });
    }
    assert.equal(f.writes.length, count);
    await select.handlers.change({ target: { value: 'solid' } });
    assert.equal(f.styles.get('--light'), '#112233');
    assert.equal(row.querySelector('.gradient-fields').hidden, true);
    await select.handlers.change({ target: { value: 'gradient' } });
    assert.equal(f.styles.get('--light'), 'linear-gradient(270deg, #112233, #aabbcc)');
    assert.equal(row.querySelector('.gradient-fields').hidden, false);
  });

  test(`${namespace}: another options page and late initial load cannot overwrite newer edits`, async () => {
    const f = fixture(namespace);
    vm.runInContext(source('colors.js'), f.context);
    f.resolve({});
    await flush();
    vm.runInContext(source('options.js'), f.context);
    // The second page changes the light color while this page is still loading.
    f.change({ colors: { newValue: { light: '#abcdef', dark: '#445566' } } }, 'local');
    f.resolve({ colors: { light: '#112233', dark: '#445566' } });
    await flush();
    assert.equal(f.rows.light.querySelector('input[type="text"]').value, '#abcdef');
    await f.rows.dark.querySelector('select').handlers.change({ target: { value: 'gradient' } });
    assert.equal(f.writes.at(-1).light.start, '#abcdef');
    assert.equal(f.styles.get('--light'), '#abcdef');
  });

  test(`${namespace}: a late storage read cannot undo a newer background`, async () => {
    const f = fixture(namespace);
    vm.runInContext(source('colors.js'), f.context);
    f.change({ colors: { newValue: { light: '#abcdef', dark: '#445566' } } }, 'local');
    f.resolve({ colors: { light: '#112233', dark: '#445566' } });
    await flush();
    assert.equal(f.styles.get('--light'), '#abcdef');
    assert.equal(JSON.parse(f.cache.get('colors')).light, '#abcdef');
  });

  test(`${namespace}: typing an invalid angle does not save intermediate digits`, async () => {
    const f = fixture(namespace);
    vm.runInContext(source('colors.js'), f.context);
    f.resolve({});
    await flush();
    vm.runInContext(source('options.js'), f.context);
    f.resolve({});
    await flush();
    const field = f.rows.light.querySelector('input[type="number"]');
    const count = f.writes.length;
    for (const value of ['3', '36', '360']) {
      field.value = value;
      await field.handlers.input({ target: field });
    }
    await field.handlers.change({ target: field });
    assert.equal(f.writes.length, count);
    field.value = '270';
    await field.handlers.input({ target: field });
    assert.equal(f.writes.length, count);
    await field.handlers.change({ target: field });
    assert.equal(f.writes.at(-1).light.angle, 270);
  });
}
