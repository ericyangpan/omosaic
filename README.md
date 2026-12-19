<p align="center"><img src="docs/assets/omosaic.png" alt="OMosaic" width="100%"></p>

<p align="center"><strong>Mask text in screenshots with synthetic pixelation.</strong><br>Keep the colors of a conversation and the space between its messages.</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-11795f"></a>
  <img alt="Version 0.4.0" src="https://img.shields.io/badge/version-0.4.0-2859fa">
  <img alt="Browser and Node.js 20+" src="https://img.shields.io/badge/JavaScript-browser%20%7C%20Node.js%2020%2B-243552">
  <img alt="Python 3.9+" src="https://img.shields.io/badge/Python-3.9%2B-3475a6">
  <img alt="Local processing" src="https://img.shields.io/badge/processing-local-11795f">
</p>

<p align="center"><b>English</b> · <a href="README.zh-hans.md">简体中文</a></p>
<p align="center"><a href="https://omosaic.yangpan.com/">Live demo</a> · <a href="#quick-start">Quick start</a> · <a href="packages/javascript/README.md">JavaScript</a> · <a href="packages/python/README.md">Python</a> · <a href="compare/README.md">Blind tests</a> · <a href="llms.txt">Agent guide</a> · <a href="#license">License</a></p>

Classic pixelation averages the pixels in each tile. The darker tiles often land exactly where a letter had more ink. OMosaic generates a fresh pattern for each selected region. Its adaptive palette can follow the background across a gradient or the boundary between two chat bubbles.

![The same chat masked with classic pixelation on the left and OMosaic on the right](docs/assets/editor-en.png)

## Quick start

Try [the live demo](https://omosaic.yangpan.com/) in your browser. Images are processed locally and blind tests use attachments. The local server also supports temporary links.

Clone the repository and start the local demo with Python 3.9 or newer. No build step or Python packages are needed for the website.

```sh
git clone https://github.com/ericyangpan/omosaic.git
cd omosaic
python3 -B server.py
```

Open [127.0.0.1:8731](http://127.0.0.1:8731/). Choose a sample, paste a screenshot or upload a PNG, JPEG, WebP or AVIF file. Drag a rectangle around the entire field with a clean margin. Hold **Space** to check the original, then download the synthetic PNG. The editor flattens transparency over white and accepts up to 16 megapixels and 16,384 pixels per side.

- **Mobile** · Tap a preview to open the full-screen editor. Drag to select, use two fingers to pan or zoom, then tap **Done**. Your regions and undo history stay on the page.
- **Language** · Chinese browser locales start in Simplified Chinese. Other locales start in English. Use the header switch to save a preference in this browser.
- **Patterns** · **New text** changes the text and seed together. **Lock pattern** keeps the seed while you change text. **Shuffle** changes the seed alone. Inferred colors may still change with the text.
- **Offline** · Opening [index.html](index.html) directly supports editing and attachment-based tests. Use the local server for the full gallery, questions and temporary links. An optional port argument overrides 8731.

## Use the library

Both implementations return a new image. Rectangles use integer pixel coordinates from the top left. Each samples the original image and later rectangles win where they overlap. Use an image at least 240 × 78 pixels for these examples.

### JavaScript

Copy [omosaic.js](packages/javascript/omosaic.js) into your project. Load it with a classic script tag in a browser. Start with the original image drawn on `canvas`.

```js
const ctx = canvas.getContext('2d');
const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
const result = OMosaic.mosaic(image, {
  regions: [{ x: 20, y: 30, width: 220, height: 48 }],
  blockSize: 16,
  palette: 'text'
});
ctx.putImageData(new ImageData(result.data, result.width, result.height), 0, 0);
```

Node.js 20+ supports `const { mosaic } = require('./packages/javascript')` from the project root. Supply decoded RGBA8 bytes. See the [API reference](packages/javascript/README.md) and [TypeScript declarations](packages/javascript/omosaic.d.ts).

### Python

Install the [local wheel](packages/python/dist/omosaic-0.4.0-py3-none-any.whl) with its Pillow and NumPy dependencies.

```sh
python3 -m pip install ./packages/python/dist/omosaic-0.4.0-py3-none-any.whl
```

```python
from PIL import Image, ImageOps
from omosaic import mosaic

with Image.open("input.png") as source:
    image = ImageOps.exif_transpose(source)
    result = mosaic(image, regions=[(20, 30, 220, 48)], block_size=16, palette="text")
    result.save("output.png")
```

See [Pillow and NumPy examples](packages/python/README.md). This checkout provides both libraries directly. Version 0.4.0 has no npm or PyPI release in this project.

## Choosing a palette

| Editor | Library | Behavior |
| --- | --- | --- |
| Adaptive | `'text'` | Editor default. Estimates gradients from the outer edge, separates flat panels and blends neighboring backgrounds. Can reveal layout, widths and colors. |
| Auto | `'auto'` | Library default. Estimates one palette from the whole rectangle. Colors can depend on the hidden text. |
| Fixed | `{base, ink}` | Uses two predetermined hex colors. For the same seed and geometry, masked pixels are independent of the original pixels. |

Each region gets its own random seed. For reproducible comparisons, pass a pair of unsigned 32-bit integers as `seed` on each region and match the decoded pixels, palette and tile size. Classic mode always uses the original tile averages.

> [!IMPORTANT]
> OMosaic targets **text inside selected rectangles**. It does not locate text, extend selections or evaluate faces, barcodes, QR codes or photos. Bubble width, repeated fields, JPEG artifacts and surrounding text may reveal information. For highly sensitive data, cover the entire field and its boundaries with an opaque fill independent of the content. Inspect the exported file before sharing.

## What the agents recovered

Five agents each evaluated one method on the same 360 fictional screenshots. Each agent could use rendering code and, for multiple choice, reference color samples. Lower answer accuracy indicates less success for the evaluator under these conditions.

| Method | Exact free responses | Skipped | Correct out of 300 choices | Identical patterns across 16 candidates |
| --- | ---: | ---: | ---: | ---: |
| Classic | 60/60 | 0 | 300 (100%) | 0/300 |
| OMosaic 0.4.0 | 0/60 | 60 | 26 (8.67%) | 267/300 |

The agent marked 24 of its 26 correct choices as guesses. Random choice averages 6.25%. Skipping every free response gives no evidence of successful recovery and cannot establish irreversibility. The two remaining hits came from bubble width. See the [five-method report](compare/README.md), [scores](compare/study/results/scores.json) and [research index](research/README.md).

### Run your own blind test

Use fictional or authorized screenshots. Generate a prompt for each method before changing the source. Give a fresh agent session only its prompt and masked PNG. Keep original images and answer records separate. Built-in examples have a local answer history until reload. Uploads are excluded. Agents may send data to external services.

Attachments are the default. **Local link** sends only the selected masked PNG to the loopback server. Anyone with the link and access to that server can read it until revocation, expiry after 30 minutes or server shutdown. Reloading clears the management list but leaves links alive. Limits are 32 MiB per image, 64 images and 128 MiB total.

## Verification

Run from the project root with Node.js 20+, Python 3.9+, Pillow and NumPy. The Python command imports the local source.

```sh
node --test tests/core.test.mjs
PYTHONPATH=packages/python/src python3 -B tests/test_python.py
python3 -B tests/test_release.py
```

The release check verifies the standalone license notices and compares the public wheel with the Python source. To check types with TypeScript 5.7 or newer, run `tsc --noEmit --strict --target es2022 --module node16 tests/types.ts`.

Browser tests for the source tree default to `http://127.0.0.1:8731/`. Set `OMOSAIC_URL` to a different server URL including its trailing slash if needed.

For a production build, run `wrangler dev --local --host localhost --port 8745` and then `node tests/cache.cjs` in another terminal. This test checks that versioned assets use long-lived caching and that paging through questions does not download the favicon again.

The [test vectors](tests/v5-vectors.json) include decoded input and output digests. With Chrome, Playwright and the local server running, run `node tests/landing.cjs`, `node tests/mobile.cjs`, `node tests/language.cjs` and `node tests/recovery.cjs`. Run `node tests/responsive.cjs` to check touch targets, rotation, gallery zoom and the question picker in both languages. Set `WEBKIT_PATH` to the Playwright WebKit executable to run this test in WebKit. Further tests cover [fixed palettes](tests/fixed-palette.cjs), [source colors](tests/original-colors.cjs) and [pattern history](tests/reroll.cjs). See the [study verification instructions](compare/README.md#verification) for the archived images.

## License

**[MIT](LICENSE) © 2026 OMosaic contributors.** Covers OMosaic's original JavaScript and Python libraries, demo, documentation and tests except where separately marked. Commercial use, modification and integration into proprietary products are permitted. Include the copyright and permission notices in copies or substantial portions. No trademark rights in the OMosaic name or logo are granted.

### Third-party comparisons

The editor and both library packages exclude these external kernels. The gallery displays pre-rendered images. Only the optional study rebuild downloads upstream code.

| Project | License at the tested revision | Scope |
| --- | --- | --- |
| Screenwide | [GPL-3.0-or-later](compare/study/licenses/Screenwide-GPL-3.0.txt) | Includes the [Rust shader adaptation](compare/study/host.rs) in this repository. |
| Sealpixel | [BUSL-1.1](compare/study/licenses/Sealpixel-BUSL-1.1.txt) | Source available with production restrictions. Its additional grant excludes third-party offerings primarily for redaction that incorporate or derive from Sealpixel. |
| Omasnap | [MIT](compare/study/licenses/Omasnap-MIT.txt) | Preserve Omasnap's own copyright and permission notice. |

See [third-party notices](THIRD_PARTY_NOTICES.md) for pinned revisions, terms and upstream sources.
