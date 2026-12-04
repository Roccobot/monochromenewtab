// The two backgrounds: defaults, validation, storage and painting before the first frame.
// chrome.storage.local is the source of truth; localStorage keeps a synchronous copy, so the new
// tab sets its color before the first frame, while chrome.storage answers only later.
// Loaded as a classic script at the top of <head>: a module would be deferred past the first paint.
// Author: Rocco Casadei, a.k.a. Roccobot
const ExtensionAPI = globalThis.browser ?? globalThis.chrome;
const Colors = {
  // Light: a soft neutral; dark: the toolbar of Rocco's 'Roccobot Dark' Vivaldi theme.
  defaults: { light: "#f6f6f6", dark: "#0f0f0f" },
  // Screen samples supplied by Rocco, not the raw, translucent Nova theme tokens.
  firefoxDefaults: {
    light: { type: 'gradient', start: '#eae3f7', end: '#f3e2de', angle: 96 },
    dark: { type: 'gradient', start: '#2f2742', end: '#432021', angle: 96 },
  },
  key: "colors",
  hex: /^#[0-9a-f]{6}$/i,

  defaultFor(mode) {
    if (ExtensionAPI.runtime.getManifest().browser_specific_settings?.gecko) {
      return { ...Colors.firefoxDefaults[mode] };
    }
    return { type: 'solid', start: Colors.defaults[mode], end: Colors.defaults[mode], angle: 90 };
  },

  // Legacy string values remain solid; only validated values can reach CSS.
  normalize(value, mode) {
    const fallback = Colors.defaultFor(mode);
    if (typeof value === 'string' && Colors.hex.test(value)) {
      return { type: 'solid', start: value.toLowerCase(), end: value.toLowerCase(), angle: fallback.angle };
    }
    if (!value || typeof value !== 'object' || !['solid', 'gradient'].includes(value.type)) {
      return fallback;
    }
    const start = typeof value.start === 'string' && Colors.hex.test(value.start)
      ? value.start.toLowerCase() : fallback.start;
    const end = typeof value.end === 'string' && Colors.hex.test(value.end)
      ? value.end.toLowerCase() : start;
    const angle = Number.isInteger(value.angle) && value.angle >= 0 && value.angle <= 359
      ? value.angle : fallback.angle;
    return { type: value.type, start, end, angle };
  },

  config(colors) {
    return Object.fromEntries(['light', 'dark'].map(mode => [mode, Colors.normalize(colors?.[mode], mode)]));
  },

  background(value, mode) {
    const { type, start, end, angle } = Colors.normalize(value, mode);
    return type === 'gradient' ? `linear-gradient(${angle}deg, ${start}, ${end})` : start;
  },

  // Both solid colors and gradients are ready before the first paint.
  apply(colors) {
    const root = document.documentElement;
    for (const mode of ["light", "dark"]) {
      root.style.setProperty(`--${mode}`, Colors.background(colors?.[mode], mode));
    }
  },

  cached() {
    try {
      return JSON.parse(localStorage.getItem(Colors.key));
    } catch {
      return null;
    }
  },

  cache(colors) {
    if (colors) {
      localStorage.setItem(Colors.key, JSON.stringify(colors));
    } else {
      localStorage.removeItem(Colors.key);
    }
  },

  async load() {
    const stored = await ExtensionAPI.storage.local.get(Colors.key);
    return stored[Colors.key] ?? null;
  },

  save(colors) {
    Colors.cache(colors);
    return colors
      ? ExtensionAPI.storage.local.set({ [Colors.key]: colors })
      : ExtensionAPI.storage.local.remove(Colors.key);
  },

  // Paints from the cache at once, then corrects from storage and follows later changes.
  follow() {
    let updated = false;
    Colors.apply(Colors.cached());
    Colors.load().then((colors) => {
      if (updated) return;
      Colors.cache(colors);
      Colors.apply(colors);
    });
    ExtensionAPI.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && Colors.key in changes) {
        updated = true;
        const colors = changes[Colors.key].newValue ?? null;
        Colors.cache(colors);
        Colors.apply(colors);
      }
    });
  },
};

Colors.follow();
