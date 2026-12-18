"""Stage the public static site without the loopback server or local trial packs."""
import json
from pathlib import Path
from shutil import copyfile

ROOT = Path(__file__).resolve().parent
SITE = ROOT / "build/site"


def public_files():
    version = json.loads((ROOT / "packages/javascript/package.json").read_bytes())["version"]
    files = {
        "_headers", "index.html", "style.css", "logo.svg", "landscape.js", "i18n.js",
        "app.js", "samples.js", "llms.txt", "llms.zh-hans.txt", "LICENSE",
        "packages/javascript/omosaic.js", "packages/javascript/omosaic.d.ts",
        f"packages/python/dist/omosaic-{version}-py3-none-any.whl",
        "tests/v5-vectors.json", "research/classic-04/scores.json",
        "research/classic-04.md", "research/classic-04.zh-hans.md",
        "research/v5.md", "research/v5.zh-hans.md",
    }
    # Enumerate the published image set. Stray screenshots must never be uploaded.
    gallery = {"app.js", "summary.js", "style.css", "chevron.svg", "results.json", "demos/crops.json"}
    questions = json.loads((ROOT / "compare/web/results.json").read_bytes())["questions"]
    gallery.update(f"cases/{i:03d}.png" for i in range(1, len(questions) + 1))
    gallery.add("proof/sealpixel-0.png")
    for i in range(3):
        gallery.update((f"proof/original-{i}.png", f"proof/omosaic-{i}.png"))
    for scene in ("chat", "span", "digits", "ticket", "gradient"):
        gallery.update((f"demos/{scene}.png", f"demos/{scene}-full.png"))
        gallery.update(f"demos/{scene}-{step}-{i}.png" for step in (8, 16, 24) for i in range(3))
    return files | {"compare/web/" + name for name in gallery}


def build():
    files = public_files()
    if SITE.resolve() != SITE:
        raise ValueError("Static output must not be a symbolic link")
    for path in SITE.rglob("*"):
        if path.is_symlink() or (not path.is_dir() and path.relative_to(SITE).as_posix() not in files):
            raise ValueError(f"Unexpected static output: {path}")
    for name in sorted(files):
        source = ROOT / name
        if source.resolve() != source or not source.is_file():
            raise ValueError(f"Missing or linked asset: {name}")
        target = SITE / name
        target.parent.mkdir(parents=True, exist_ok=True)
        copyfile(source, target)
    print(f"Staged {len(files)} files in {SITE.relative_to(ROOT)}")


if __name__ == "__main__":
    build()
