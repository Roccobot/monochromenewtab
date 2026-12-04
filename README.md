# Monochrome New Tab

A browser extension that gives new tabs a solid color or a two-color gradient of your choice.
Choose a background for light mode and another for dark mode. New tabs follow your preferred
website appearance automatically; matching the browser toolbar is a manual choice.

Made for Vivaldi first, with packages for Chromium browsers and Firefox desktop 142 or later. No search box, no
shortcuts, no images: just the color. The new tab uses a small grey rounded-square favicon, not
the extension icon.

## Install

### Chromium: from the source (load unpacked)

1. Download this repository (Code, Download ZIP) and unzip it, or clone it.
2. Open the extensions page: `vivaldi://extensions` in Vivaldi, `chrome://extensions` in Chrome.
3. Turn on **Developer mode**.
4. Click **Load unpacked** and choose the `extension` folder.
5. The options page opens by itself: choose your two backgrounds there.

### The Vivaldi step

Vivaldi only hands the new tab to an extension when you allow it:

1. Open Settings, then **Tabs**, then **New Tab Page**.
2. Choose **Start Page** and tick **Controlled by Extension**. Without this, Vivaldi keeps showing
   its Speed Dial.
3. Leave **Focus Page Content on New Tab** off, so the address bar keeps the cursor.
4. In Settings, **Appearance**, keep **Website Appearance** on **Auto**: the new tab then switches
   between light and dark together with your system.

### Chrome

The new tab changes as soon as the extension is installed. If Chrome asks whether to keep the
change, keep it. Chrome may add a footer with the extension name to the new tab: right-click it
to hide it.

### Firefox

For a temporary test, build the Firefox ZIP using the command below, then:

1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on** and select `monochromenewtab-firefox-<version>.zip`.
3. Keep the new tab change if Firefox asks, then choose your colors in the options page.

Temporary extensions are removed when Firefox restarts. A Mozilla-signed XPI is required for
permanent installation and can be distributed through
Firefox Add-ons or directly by the developer. The Firefox package declares that no data is collected.
The light or dark color follows Firefox's website appearance setting. Screen sampling is only
shown in browsers that provide the EyeDropper API; the color picker and hex fields always work.

To reopen the options in Firefox, go to `about:addons`, choose **Extensions**, then open the
three-dot menu for Monochrome New Tab and choose **Preferences** (**Options** on Windows).

## Choosing backgrounds

Open the extension options (in Chromium, right-click the extension icon, then Options; in
Firefox, use the path above). For each mode you can:

- choose **Solid color** or **Gradient** independently for each mode;
- use the color pickers for the start and end colors;
- type a hex color, like `#0f0f0f`;
- click the eyedropper button and then the empty part of your toolbar, to copy its exact color
  (where the browser supports the EyeDropper API);
- set the gradient angle from 0 to 359 degrees: 0 points up, 90 right, 180 down, 270 left;
- preview changes immediately; the angle is saved when you finish editing the field;
- go back to the browser-specific defaults with **Reset to defaults**.

Chromium defaults remain solid: `#f6f6f6` for light and `#0f0f0f` for dark. Firefox defaults
are gradients sampled by Rocco from his Nova theme: `#eae3f7` to `#f3e2de` in light mode,
`#2f2742` to `#432021` in dark mode, at 96 degrees. These samples approximate the visible
colors; they do not reproduce all the transparency and geometry of the browser UI.
Existing saved colors remain solid after updating. Switching between solid and gradient keeps
the second color and angle, and settings changes update other open options pages.

Chrome's own toolbar is `#ffffff` in light mode and `#3c3c3c` in dark mode. In Vivaldi the toolbar
follows your theme, so the eyedropper is the quickest way to match it.

## Privacy

Monochrome New Tab collects no data. It asks for one permission, `storage`, to keep your
background settings on your computer, and it has no access to the websites you visit and makes no network
requests. The full policy is in [PRIVACY.md](PRIVACY.md).

## Build the store package

```sh
python3 scripts/package.py
```

writes `monochromenewtab-<version>.zip` from the `extension` folder. The version people see is
`version_name` in `extension/manifest.json`; the script derives the `version` field from it.
It also derives the favicon URL from the original SVG bytes, so an updated icon gets a new
cache key even when the browser keeps the old favicon after an extension update.

For Firefox, use:

```sh
python3 scripts/package.py --browser firefox
```

This writes `monochromenewtab-firefox-<version>.zip`. The manifest inside the ZIP uses Firefox
background scripts and includes its extension ID and no-data declaration. The source manifest
remains the Chromium manifest, and both packages use the same scripts, pages and icons.

Run the packaging checks with `python3 scripts/package.py --check` and the anti-regression
tests with `python3 -m unittest discover -s scripts -p 'test_*.py'`.
Run the shared script tests with `node --test scripts/test_extension.cjs`.

## License

MIT, see [LICENSE](LICENSE). Made by Rocco Casadei, a.k.a. Roccobot.
