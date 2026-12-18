# OMosaic for Python

**English** · [简体中文](README.zh-hans.md)

Mask text in still screenshots locally using Python 3.9+, Pillow and NumPy. Select the text yourself. Faces, photos and QR codes are outside the evaluation scope. The library runs without a browser or Node.js.

## Install

Run this command from the folder containing the wheel. pip resolves the dependencies.

```sh
python3 -m pip install ./omosaic-0.4.0-py3-none-any.whl
```

From the repository root you can also run `python3 -m pip install ./packages/python`. This project has not published this version to PyPI.

## Pillow

```python
from PIL import Image, ImageOps
from omosaic import mosaic

with Image.open("input.png") as source:
    image = ImageOps.exif_transpose(source)
    result = mosaic(
        image,
        regions=[(20, 30, 220, 48), (20, 120, 160, 48)],
        block_size=16,
        palette="text",
    )
    result.save("output.png")
```

Use an image at least 240 × 168 pixels after orientation correction. Supply one or more in-bounds rectangles as integer `(x, y, width, height)` tuples from the top left. Every region uses the same source. Later regions overwrite earlier overlaps.

## Text and backgrounds

`palette="text"` matches the editor’s **Adaptive** setting. It identifies horizontal and vertical boundaries in flat backgrounds and repaints each panel with its own colors. White and green chat bubbles can keep different tones and a flat gap can stay flat. OMosaic does no OCR. Include all strokes and a clean margin.

Version 0.4.0 estimates gradients from the outer edge. JPEG artifacts reaching the edge can affect the result. Flat boundaries snap to coarse intervals and edge tiles mix adjacent colors by area. Very small regions, complex textures or compression noise can cause a fallback to a single palette. Color and layout, especially bubble width, may reveal information.

## NumPy and reproducible tests

```python
import numpy as np
from omosaic import mosaic

image = np.zeros((72, 256, 3), dtype=np.uint8)
result = mosaic(
    image,
    regions=[dict(x=0, y=0, width=256, height=72, seed=(31415, 92653))],
    block_size=12,
    palette={"base": "#ffffff", "ink": "#202020"},
)
```

- `mosaic(image, regions, *, block_size=16, palette="auto", mode="synthetic")` returns a fresh image or array. Pillow RGB and RGBA inputs keep their mode. RGB with color-key transparency and other modes convert to RGBA. NumPy inputs use uint8 RGB or RGBA with shape H × W × 3 or H × W × 4. Convert OpenCV BGR to RGB first.
- Pixels outside the regions stay unchanged, including hidden RGB. Transparent pixels inside are composited over white and output is opaque. Only the current frame is processed. File metadata such as EXIF is omitted.
- `block_size` is an integer of at least 2. Each synthetic region gets its own seed. `mode="classic"` always uses original per-tile averages.
- The library default `palette="auto"` estimates one palette for each region. A fixed palette accepts `base` and `ink` as #rrggbb strings.
- `new_seed()` returns two unsigned 32-bit integers. Pass a `seed` in a region dictionary for reproducibility. Match decoded RGBA bytes, parameters and seeds across implementations. JPEG decoders may differ.
- `tones(base, ink)` returns six tones. `palette_of(crop)` estimates a reusable palette for the whole input. It applies to every region when passed as `palette`. Recompute it when the input or crop changes.

For sensitive text use fixed bounds and predetermined colors or an opaque cover. Inspect the edges, context and compression artifacts before sharing.

## License

[MIT](LICENSE) © 2026 OMosaic contributors. Include the copyright and permission notices in copies or substantial portions of the library.
