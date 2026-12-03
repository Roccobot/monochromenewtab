#!/usr/bin/env python3
"""Keep the manifest version in step with version_name, and build the ZIP for the stores.

Usage:
    python3 scripts/package.py --check   verify version and favicon cache key
    python3 scripts/package.py [OUTDIR]  sync generated fields, then build the ZIP

version_name is the only number written by hand: SlimVer x.xx, the one people read. The manifest
`version` field is what Chrome and Vivaldi compare for updates, and it rejects leading zeros
(1.05 is invalid), so it is derived as x.<integer of xx>: 0.10 -> 0.10, 1.05 -> 1.5,
1.10 -> 1.10. The mapping keeps the order of SlimVer.

Author: Rocco Casadei, a.k.a. Roccobot
"""
import json
import hashlib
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
    if "--check" in args:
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
    out = pathlib.Path(args[0]) if args else ROOT
    target = out / f"monochromenewtab-{manifest['version_name']}.zip"
    with zipfile.ZipFile(target, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(EXTENSION.rglob("*")):
            if path.is_file() and path.name != ".DS_Store":
                archive.write(path, path.relative_to(EXTENSION).as_posix())
    print(target)


if __name__ == "__main__":
    main(sys.argv[1:])
