"""Anti-regression tests for favicon cache invalidation in the actual package.

Author: Rocco Casadei, a.k.a. Roccobot
"""
import pathlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile
from urllib.parse import urlsplit


ROOT = pathlib.Path(__file__).resolve().parent.parent


class FaviconPackagingTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = pathlib.Path(self.temp.name)
        shutil.copytree(ROOT / 'extension', self.root / 'extension')
        (self.root / 'scripts').mkdir()
        shutil.copyfile(ROOT / 'scripts/package.py', self.root / 'scripts/package.py')

    def run_package(self, *args):
        return subprocess.run(
            [sys.executable, str(self.root / 'scripts/package.py'), *args],
            cwd=self.root, capture_output=True, text=True,
        )

    def packaged_icon(self):
        result = self.run_package(str(self.root))
        self.assertEqual(result.returncode, 0, result.stderr)
        with zipfile.ZipFile(next(self.root.glob('*.zip'))) as archive:
            html = archive.read('newtab.html').decode()
            href = re.search(r'<link rel="icon"[^>]*href="([^"]+)"', html).group(1)
            asset = archive.read(urlsplit(href).path)
        return href, asset

    def test_new_icon_does_not_reuse_the_old_cached_url(self):
        href, asset = self.packaged_icon()
        self.assertNotEqual(href, 'icons/blank-tab.svg')
        self.assertEqual(asset, (self.root / 'extension/icons/blank-tab.svg').read_bytes())

    def test_changing_the_icon_changes_its_url_and_check_rejects_stale_html(self):
        before, _ = self.packaged_icon()
        icon = self.root / 'extension/icons/blank-tab.svg'
        icon.write_bytes(icon.read_bytes() + b'\n<!-- Updated artwork -->\n')
        check = self.run_package('--check')
        self.assertNotEqual(check.returncode, 0, 'Stale favicon URL was accepted')
        after, asset = self.packaged_icon()
        self.assertNotEqual(before, after)
        self.assertEqual(asset, icon.read_bytes())
        self.assertEqual(self.run_package('--check').returncode, 0)
        self.assertEqual(self.packaged_icon()[0], after)

    def test_firefox_package_has_its_manifest_without_changing_chromium(self):
        source = self.root / 'extension/manifest.json'
        original = json.loads(source.read_text())
        result = self.run_package('--browser', 'firefox', str(self.root))
        self.assertEqual(result.returncode, 0, result.stderr)
        archive_path = self.root / f"monochromenewtab-firefox-{original['version_name']}.zip"
        with zipfile.ZipFile(archive_path) as archive:
            manifest = json.loads(archive.read('manifest.json'))
            self.assertEqual(manifest['background'], {'scripts': ['background.js']})
            self.assertNotIn('minimum_chrome_version', manifest)
            self.assertEqual(manifest['permissions'], ['storage'])
            self.assertEqual(manifest['browser_specific_settings'], {'gecko': {
                'id': '@monochromenewtab.roccobot',
                'strict_min_version': '142.0',
                'data_collection_permissions': {'required': ['none']},
            }})
            self.assertEqual(manifest['version_name'], original['version_name'])
            for name in ('background.js', 'options.html', 'options.js', 'colors.js',
                         'newtab.html', 'icons/blank-tab.svg'):
                self.assertEqual(archive.read(name), (self.root / 'extension' / name).read_bytes())
        self.assertEqual(json.loads(source.read_text()), original)
        self.assertEqual(self.run_package('--browser', 'firefox', '--check').returncode, 0)
        self.packaged_icon()
        with zipfile.ZipFile(self.root / f"monochromenewtab-{original['version_name']}.zip") as archive:
            self.assertEqual(json.loads(archive.read('manifest.json')), original)

    def test_invalid_browser_is_rejected_without_writing_a_package(self):
        result = self.run_package('--browser', 'unknown', str(self.root))
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(list(self.root.glob('*.zip')), [])


if __name__ == '__main__':
    unittest.main()
