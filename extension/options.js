// Shared solid and gradient editor. Every valid change is saved immediately.
// Author: Rocco Casadei, a.k.a. Roccobot
const MODES = ['light', 'dark'];
const rows = Object.fromEntries(
  MODES.map(mode => [mode, document.querySelector(`.color-row[data-mode="${mode}"]`)]),
);
const status = document.getElementById('status');
const manifest = ExtensionAPI.runtime.getManifest();
const browserTarget = manifest.browser_specific_settings?.gecko ? 'firefox' : 'chromium';
for (const section of document.querySelectorAll('[data-browser]')) {
  section.hidden = section.dataset.browser !== browserTarget;
}
let current = Colors.config(Colors.cached());
let revision = 0;

function show(colors) {
  current = Colors.config(colors);
  for (const mode of MODES) {
    const row = rows[mode];
    row.querySelector('select').value = current[mode].type;
    row.querySelector('.gradient-fields').hidden = current[mode].type !== 'gradient';
    for (const endpoint of ['start', 'end']) {
      row.querySelector(`.${endpoint}-color input[type="color"]`).value = current[mode][endpoint];
      const field = row.querySelector(`.${endpoint}-color input[type="text"]`);
      field.value = current[mode][endpoint];
      field.removeAttribute('aria-invalid');
    }
    const angle = row.querySelector('input[type="number"]');
    angle.value = current[mode].angle;
    angle.removeAttribute('aria-invalid');
  }
  Colors.apply(current);
}

async function store(mode, field, value) {
  revision++;
  show({ ...current, [mode]: { ...current[mode], [field]: value } });
  await Colors.save(current);
  status.textContent = 'Saved.';
}

for (const mode of MODES) {
  const row = rows[mode];
  row.querySelector('select').addEventListener('change', event => {
    store(mode, 'type', event.target.value);
  });
  for (const endpoint of ['start', 'end']) {
    row.querySelector(`.${endpoint}-color input[type="color"]`).addEventListener('input', event => {
      store(mode, endpoint, event.target.value.toLowerCase());
    });
    row.querySelector(`.${endpoint}-color input[type="text"]`).addEventListener('input', event => {
      const value = event.target.value.trim();
      if (Colors.hex.test(value)) {
        store(mode, endpoint, value.toLowerCase());
      } else {
        event.target.setAttribute('aria-invalid', 'true');
        status.textContent = 'Use a hex color like #0f0f0f.';
      }
    });
    if ('EyeDropper' in window) {
      const button = row.querySelector(`.${endpoint}-color .eyedropper`);
      button.hidden = false;
      button.addEventListener('click', async () => {
        try {
          const { sRGBHex } = await new EyeDropper().open();
          store(mode, endpoint, sRGBHex.toLowerCase());
        } catch {
          // The user cancelled the picker.
        }
      });
    }
  }
  const angleField = row.querySelector('input[type="number"]');
  for (const eventType of ['input', 'change']) {
    angleField.addEventListener(eventType, event => {
      const raw = event.target.value.trim();
      const value = Number(raw);
      if (raw && Number.isInteger(value) && value >= 0 && value <= 359) {
        event.target.removeAttribute('aria-invalid');
        if (eventType === 'change') {
          store(mode, 'angle', value);
        } else {
          Colors.apply({ ...current, [mode]: { ...current[mode], angle: value } });
          status.textContent = 'Preview.';
        }
      } else {
        Colors.apply(current);
        event.target.setAttribute('aria-invalid', 'true');
        status.textContent = 'Use an angle from 0 to 359 degrees.';
      }
    });
  }
}
document.getElementById('eyedropper-hint').hidden = !('EyeDropper' in window);
document.getElementById('reset').addEventListener('click', async () => {
  revision++;
  show(null);
  await Colors.save(null);
  status.textContent = 'Defaults restored.';
});
document.getElementById('version').textContent = manifest.version_name;
show(current);
ExtensionAPI.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && Colors.key in changes) {
    revision++;
    show(changes[Colors.key].newValue ?? null);
  }
});
const loadRevision = revision;
Colors.load().then(colors => {
  if (revision === loadRevision) show(colors);
});
