#!/usr/bin/env python3
"""Keep the manifest version in step with version_name, and build the ZIP for the stores.

Usage:
    python3 scripts/package.py --check   verify version and favicon cache key
    python3 scripts/package.py [OUTDIR]  sync generated fields, then build the ZIP
    python3 scripts/package.py --browser firefox [OUTDIR]  build the Firefox ZIP

version_name is the only number written by hand: SlimVer x.xx, the one people read. The manifest
`version` field is what Chrome and Vivaldi compare for updates, and it rejects leading zeros
(1.05 is invalid), so it is derived as x.<integer of xx>: 0.10 -> 0.10, 1.05 -> 1.5,
1.10 -> 1.10. The mapping keeps the order of SlimVer.

Author: Rocco Casadei, a.k.a. Roccobot
"""
import json
import hashlib
import argparse
import pathlib
import re
import sys
import zipfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
EXTENSION = ROOT / "extension"
MANIFEST = EXTENSION / "manifest.json"
NEWTAB = EXTENSION / "newtab.html"
FAVICON = EXTENSION / "icons/blank-tab.svg"


def derived(version_name):
    match = re.fullmatch(r"(\d+)\.(\d\d)", version_name)
    if not match:
        sys.exit(f"version_name {version_name!r} is not SlimVer x.xx")
    return f"{int(match.group(1))}.{int(match.group(2))}"


def main(args):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('outdir', nargs='?', default=str(ROOT))
    parser.add_argument('--browser', choices=('chromium', 'firefox'), default='chromium')
    parser.add_argument('--check', action='store_true')
    options = parser.parse_args(args)
    manifest = json.loads(MANIFEST.read_text())
    want = derived(manifest["version_name"])
    # Chromium can keep an old favicon across extension updates at the same URL.
    # Hash the original bytes so a new drawing always gets a new cache key.
    favicon_href = f"icons/blank-tab.svg?v={hashlib.sha256(FAVICON.read_bytes()).hexdigest()}"
    html = NEWTAB.read_text()
    pattern = r'(<link\b[^>]*\brel="icon"[^>]*\bhref=")[^"]*(")'
    updated_html, count = re.subn(pattern, lambda match: match[1] + favicon_href + match[2], html)
    if count != 1:
        sys.exit("newtab.html must declare exactly one favicon")
    if options.check:
        if manifest["version"] != want:
            sys.exit(f"manifest version {manifest['version']} should be {want}")
        if html != updated_html:
            sys.exit("favicon cache key is stale; run scripts/package.py")
        print(f"version {want} matches version_name {manifest['version_name']}; favicon cache key matches SVG")
        return
    if manifest["version"] != want:
        # Only the version line changes, so the hand-written layout of the manifest stays.
        text = re.sub(r'("version":\s*)"[^"]*"', rf'\g<1>"{want}"', MANIFEST.read_text(), count=1)
        MANIFEST.write_text(text)
    if html != updated_html:
        NEWTAB.write_text(updated_html)
    manifest['version'] = want
    if options.browser == 'firefox':
        manifest.pop('minimum_chrome_version', None)
        manifest['background'] = {'scripts': ['background.js']}
        manifest['browser_specific_settings'] = {'gecko': {
            'id': '@monochromenewtab.roccobot',
            'strict_min_version': '142.0',
            'data_collection_permissions': {'required': ['none']},
        }}
    out = pathlib.Path(options.outdir)
    suffix = '-firefox' if options.browser == 'firefox' else ''
    target = out / f"monochromenewtab{suffix}-{manifest['version_name']}.zip"
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(EXTENSION.rglob("*")):
            if path.is_file() and path.name != ".DS_Store":
                name = path.relative_to(EXTENSION).as_posix()
                if name == 'manifest.json' and options.browser == 'firefox':
                    archive.writestr(name, json.dumps(manifest, indent=2) + '\n')
                else:
                    archive.write(path, name)
    print(target)


if __name__ == "__main__":
    main(sys.argv[1:])
