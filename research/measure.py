"""Distinguishability of synthetic Chinese labels. No user images or OCR."""
from collections import Counter
from io import BytesIO
from itertools import product
from math import log2
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

WIDTH, HEIGHT = 96, 48
FIRST = "青白赤金云松春秋晨暮冬夏东西南北山水星月竹兰海林风雨花雪江河天石"
LAST = "山川林海舟城桥泉溪湖岛谷峰云月星风雪雨光木石竹兰松柏梅花江河田园"
BLOCKS = (4, 8, 12, 16, 24, 32, 48)


def render(text, font):
    canvas = Image.new("L", (WIDTH, HEIGHT), 255)
    ImageDraw.Draw(canvas).text((48, 24), text, font=font, anchor="mm", fill=0)
    return np.asarray(canvas)


def average(a, block):
    """Mean of 8-bit values, clipping the final row of partial blocks."""
    h, w = a.shape
    return np.array([[round(float(a[y:y+block, x:x+block].mean()))
                      for x in range(0, w, block)] for y in range(0, h, block)],
                    dtype=np.uint8)


def pattern():
    # Public and repeatable. No input image, label, or content-derived seed.
    return np.random.default_rng(42).choice(
        np.array([134, 161, 188, 210, 233], dtype=np.uint8), (4, 8))


def encode(a, fmt="PNG"):
    with BytesIO() as buf:
        Image.fromarray(a).save(buf, fmt, **({"quality": 85} if fmt == "JPEG" else {}))
        return buf.getvalue()


def replace(a, box, tiles):
    x0, y0, x1, y1 = box
    out = a.copy()
    out[y0:y1, x0:x1] = np.asarray(Image.fromarray(tiles).resize(
        (x1-x0, y1-y0), Image.Resampling.NEAREST))
    return out


def report(method, outputs):
    counts = Counter(outputs)
    n = sum(counts.values())
    bits = sum(c/n * log2(n/c) for c in counts.values())
    print(f"{method:22} {len(counts):6} {sum(c==1 for c in counts.values()):7} {bits:8.3f}")
    return len(counts)


def main():
    font = ImageFont.truetype(sys.argv[1] if len(sys.argv) > 1 else
                              "/System/Library/Fonts/Hiragino Sans GB.ttc", 24)
    samples = [render(a+b, font) for a,b in product(FIRST, LAST)]
    assert len(samples) == len({a.tobytes() for a in samples}) == 1024
    print(font.getname(), "N =", len(samples))
    print(f"{'method':22} {'types':>6} {'singles':>7} {'bits':>8}")
    for block in (*BLOCKS, WIDTH):
        report(f"mean {block}", (average(a, block).tobytes() for a in samples))
    for shift in (4, 8, 12):
        # Move text within the white margins, with no clipping.
        assert all((a[:, -shift:] == 255).all() for a in samples)
        report(f"mean 24 shift {shift}", (average(np.roll(a, shift, axis=1), 24).tobytes()
                                      for a in samples))
    report("blur radius 12", (Image.fromarray(a).filter(
        ImageFilter.GaussianBlur(12)).tobytes() for a in samples))
    for name, tiles in (("solid", np.zeros((1, 1), dtype=np.uint8)),
                        ("synthetic", pattern())):
        k = report(name, (encode(replace(a, (0,0,WIDTH,HEIGHT), tiles)) for a in samples))
        assert k == 1

    # Same union box for all labels, including every non-white antialiased pixel.
    ys, xs = np.where(np.minimum.reduce(samples) < 255)
    box = (int(xs.min()), int(ys.min()), int(xs.max())+1, int(ys.max())+1)
    print("Union box", box, "(right and bottom exclusive)")
    tiles = pattern()
    k = report("raw then replace", (encode(replace(a, box, tiles)) for a in samples))
    assert k == 1
    jpeg = [np.asarray(Image.open(BytesIO(encode(a, "JPEG")))) for a in samples]
    x0,y0,x1,y1 = box
    for pad in (0, 2, 4, 8):
        region = (max(0,x0-pad), max(0,y0-pad), min(WIDTH,x1+pad), min(HEIGHT,y1+pad))
        report(f"JPEG then replace +{pad}", (encode(replace(a, region, tiles)) for a in jpeg))
    k = report("replace then JPEG", (encode(replace(a, box, tiles), "JPEG") for a in samples))
    assert k == 1


if __name__ == "__main__":
    main()
