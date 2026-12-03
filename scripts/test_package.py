"""Anti-regression tests for favicon cache invalidation in the actual package.

Author: Rocco Casadei, a.k.a. Roccobot
"""
import pathlib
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


if __name__ == '__main__':
    unittest.main()
