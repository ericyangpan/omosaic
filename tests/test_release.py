"""Check public download contents independently of the archived study wheel."""
import json
import unittest
import zipfile
from email.parser import BytesParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
JS = ROOT / "packages/javascript"
PY = ROOT / "packages/python"
LICENSE = (ROOT / "LICENSE").read_bytes()
PACKAGE = json.loads((JS / "package.json").read_bytes())


class ReleaseTests(unittest.TestCase):
    def test_standalone_files(self):
        self.assertEqual(PACKAGE["license"], "MIT")
        self.assertEqual((JS / "LICENSE").read_bytes(), LICENSE)
        for field in ("main", "types"):
            path = JS / PACKAGE[field]
            self.assertIn(path.name, PACKAGE["files"])
            self.assertIn(LICENSE, path.read_bytes())

    def test_download_matches_source(self):
        version = PACKAGE["version"]
        name = f"omosaic-{version}-py3-none-any.whl"
        directory = f"omosaic-{version}.dist-info"
        for doc in ("index.html", "llms.txt", "llms.zh-hans.txt", "README.md", "README.zh-hans.md"):
            self.assertIn(f"packages/python/dist/{name}", (ROOT / doc).read_text())
        self.assertEqual((PY / "LICENSE").read_bytes(), LICENSE)
        with zipfile.ZipFile(PY / "dist" / name) as wheel:
            self.assertIsNone(wheel.testzip())
            metadata = BytesParser().parsebytes(wheel.read(f"{directory}/METADATA"))
            self.assertEqual(metadata["Version"], version)
            self.assertEqual(metadata["License-Expression"], "MIT")
            self.assertEqual(wheel.read(f"{directory}/licenses/LICENSE"), LICENSE)
            source = {p.relative_to(PY / "src").as_posix(): p.read_bytes()
                      for p in (PY / "src/omosaic").rglob("*.py")}
            self.assertEqual({p: wheel.read(p) for p in wheel.namelist()
                              if p.startswith("omosaic/")}, source)


if __name__ == "__main__":
    unittest.main()
