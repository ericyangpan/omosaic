# SPDX-License-Identifier: MIT
"""OMosaic v5. Keep output bytes in sync with packages/javascript/omosaic.js."""
from __future__ import annotations

import math
import re
import secrets
from bisect import bisect_right
from collections.abc import Mapping
from numbers import Integral

import numpy as np
from PIL import Image

_STEPS = (0, .08, .17, .27, .39, .54)
_THRESHOLDS = (.13, .39, .61, .8, .99)
_U32 = 0xffffffff


def new_seed() -> tuple[int, int]:
    """Generate a fresh texture seed independently of the original pixels."""
    return secrets.randbits(32), secrets.randbits(32)


def _blend(base, ink):
    # Uint8ClampedArray rounds halfway values to the nearest even integer.
    return tuple(tuple(round(a + t * (b - a)) for a, b in zip(base, ink)) + (255,)
                 for t in _STEPS)


def tones(base: str, ink: str):
    """Return the six opaque RGBA tones for two #rrggbb colors."""
    def rgb(color):
        if not isinstance(color, str) or not re.fullmatch(r"#[0-9a-fA-F]{6}", color):
            raise ValueError("Expected a #rrggbb color")
        return bytes.fromhex(color[1:])
    return _blend(rgb(base), rgb(ink))


def _integer(n):
    return isinstance(n, Integral) and not isinstance(n, bool)


def _palette(value):
    if isinstance(value, str) and value == "auto":
        return None
    if isinstance(value, Mapping):
        return tones(value.get("base"), value.get("ink"))
    if not isinstance(value, (tuple, list)) or len(value) not in (1, 6, 8):
        raise ValueError("Expected 'auto', a base/ink mapping or a palette_of result")
    for color in value:
        if (not isinstance(color, (tuple, list)) or len(color) != 4 or color[3] != 255
                or not all(_integer(v) and 0 <= v <= 255 for v in color)):
            raise ValueError("Expected opaque RGBA colors")
    return tuple(map(tuple, value))


def _region(region, image_width, image_height):
    seed = None
    if isinstance(region, Mapping):
        seed = region.get("seed")
        region = tuple(region.get(k) for k in ("x", "y", "width", "height"))
    if (not isinstance(region, (list, tuple)) or len(region) != 4
            or not all(map(_integer, region))):
        raise ValueError("Expected (x, y, width, height) integers or a region mapping")
    x, y, w, h = map(int, region)
    if x < 0 or y < 0 or w <= 0 or h <= 0 or x+w > image_width or y+h > image_height:
        raise ValueError("Region must be nonempty and inside the image")
    if seed is not None:
        if (not isinstance(seed, (tuple, list)) or len(seed) != 2
                or not all(_integer(v) and 0 <= v <= _U32 for v in seed)):
            raise ValueError("Seed must contain two unsigned 32-bit integers")
        seed = tuple(map(int, seed))
    return np.s_[y:y+h, x:x+w], seed


def _array(image):
    if isinstance(image, Image.Image):
        if image.mode not in ("RGB", "RGBA") or (image.mode == "RGB" and "transparency" in image.info):
            image = image.convert("RGBA")
        image = np.asarray(image)
    if (not isinstance(image, np.ndarray) or image.dtype != np.uint8
            or image.ndim != 3 or image.shape[-1] not in (3, 4) or not image.size):
        raise TypeError("Expected a Pillow image or nonempty H × W × 3/4 uint8 array")
    return image


def _opaque(pixels):
    if pixels.shape[-1] == 3:
        return pixels
    # The denominator 255 is odd, so a composite never lands exactly at .5.
    rgb = pixels[:, :, :3].astype(np.uint16)
    return (255 - ((255 - rgb) * pixels[:, :, 3:] + 127) // 255).astype(np.uint8)


def _stable_colors(rgb, bg):
    """Stabilize colors in noisy text by averaging the top contrast tail."""
    dist = np.abs(rgb.astype(np.int16) - np.asarray(bg, dtype=np.int16)).max(axis=1)
    hist = np.bincount(dist, minlength=256)
    if hist[1:15].sum() < len(rgb) * .06:
        return None
    sums = [np.bincount(dist, weights=ch, minlength=256) for ch in rgb.T]
    remaining = total = len(rgb) * .05
    acc = [0., 0., 0.]
    for d in range(255, -1, -1):
        if not hist[d]:
            continue
        take = min(remaining, int(hist[d]))
        for i in range(3):
            acc[i] += float(sums[i][d]) * (take / int(hist[d]))
        remaining -= take
        if remaining <= 0:
            break

    base = tuple(min(255, ((v + 8) // 16) * 16) for v in bg)
    color = [v / total for v in acc]
    hi, lo = max(color), min(color)
    if hi - lo < 80:
        gray = (32, 96, 128, 176, 224)[bisect_right((80, 112, 152, 192), (hi+lo)/2)]
        ink = (gray,) * 3
    else:
        light, dark = (152, 40) if hi < 176 else (216, 40) if lo < 96 else (240, 112)
        def quantize(v):
            # Math.round in the JavaScript hue bins rounds positive ties up.
            level = 4 * (v - lo) / (hi - lo)
            return dark + (int(level) + (level % 1 >= .5)) * (light-dark) // 4
        ink = tuple(map(quantize, color))
    return None if ink == base else _blend(base, ink)


def _unpack(k):
    return (k >> 8, (k >> 4) & 15, k & 15)


def _center(k):
    return tuple(v * 16 + 8 for v in _unpack(k))


def _keys(rgb):
    r, g, b = rgb.T
    return (r.astype(np.uint16) << 8) | (g.astype(np.uint16) << 4) | b


def _auto(pixels):
    rgb = pixels.reshape(-1, 3)
    n = len(rgb)
    if np.all(rgb == rgb[0]):
        return (tuple(map(int, rgb[0])) + (255,),)
    keys = _keys(rgb >> 4)
    counts = np.bincount(keys, minlength=4096)
    base = int(counts.argmax())
    support = counts[base]
    bins = np.flatnonzero(counts).tolist()
    if .08*n <= support <= .25*n:
        r, g, b = _unpack(base)
        support = counts.reshape((16,)*3)[max(0, r-1):r+2, max(0, g-1):g+2,
                                           max(0, b-1):b+2].sum()
        if support < .45*n:
            support = 0
    if support <= .25*n:
        # Ties retain ascending color order, independently of pixel positions.
        bins.sort(key=lambda k: -counts[k])
        cumulative = counts[bins].cumsum()
        return tuple(_center(bins[cumulative.searchsorted((i+.5)*n/8)]) + (255,)
                     for i in range(8))

    local = _keys(rgb[keys == base] & 15)
    most = int(np.bincount(local).argmax())
    bg = tuple(16*a + b for a, b in zip(_unpack(base), _unpack(most)))
    stable = _stable_colors(rgb, bg)
    if stable is not None:
        return stable

    peak, ink = 0, bg
    for k in bins:
        if k == base:
            continue
        c = _center(k)
        score = sum((v-u)**2 for v, u in zip(c, bg)) * math.sqrt(counts[k])
        if score > peak:
            peak, ink = score, c
    if peak and max(abs(v-u) for v, u in zip(ink, bg)) > 64:
        if max(ink) < 80:
            ink = (32,)*3
        elif min(ink) >= 176:
            ink = (224,)*3
        else:
            ink = tuple(v//32*32 + 16 for v in ink)
    return _blend(bg, ink)


def palette_of(image):
    """Estimate the v5 palette of an image or cropped region."""
    return _auto(_opaque(_array(image)))


def _bands(words):
    """Find long straight seams with solid backgrounds on both sides."""
    lines, span = words.shape
    depth, minimum = 10, max(16, (span + 7) // 8)
    cuts = [0]
    if span < minimum:
        return [0, lines]
    for line in range(depth, lines - depth + 1):
        if line - cuts[-1] < depth:
            continue
        a, b = words[line-1], words[line]
        if np.count_nonzero(a != b) < minimum:
            continue
        changes = (a[1:] != a[:-1]) | (b[1:] != b[:-1])
        ends = np.concatenate(([0], np.flatnonzero(changes)+1, [span]))
        for i in np.flatnonzero(np.diff(ends) >= minimum):
            x, end = ends[i:i+2]
            if a[x] == b[x]:
                continue
            flat = ((words[line-depth:line, x:end] == a[x]).all(axis=0) &
                    (words[line:line+depth, x:end] == b[x]).all(axis=0))
            gaps = np.concatenate(([-1], np.flatnonzero(~flat), [len(flat)]))
            if (np.diff(gaps) > minimum).any():
                cuts.append(line)
                if len(cuts) > 32:
                    return None
                break
    return cuts + [lines]


def _edge_model(rgb):
    """Use only the outermost edge pair for a gradient, including detection."""
    h, w = rgb.shape[:2]
    if min(h, w) < 24:
        return None

    def axis(vertical):
        span = h if vertical else w
        n = min(32, span // 12)
        if n < 4:
            return None
        ends, groups = [], []
        total = valid = 0
        for edge in (rgb[:, 0], rgb[:, -1]) if vertical else (rgb[0], rgb[-1]):
            colors = []
            for i in range(n):
                chunk = edge[i*span//n:(i+1)*span//n]
                if (np.ptp(chunk, axis=0) > 28).any():
                    colors.append(None)
                    continue
                color = (chunk.sum(axis=0)//len(chunk)).tolist()
                total += sum(color)
                valid += 1
                if not any(all(abs(a-b) <= 16 for a, b in zip(color, g)) for g in groups):
                    groups.append(color)
                colors.append(color)
            good = [c for c in colors if c is not None]
            if len(good)*2 < n:
                return None
            prev = good[0]
            for i, color in enumerate(colors):
                prev = colors[i] = color or prev
            padded = np.pad(np.array(colors, dtype=np.int32), ((1, 1), (0, 0)), mode="edge")
            ends.append((padded[:-2]+2*padded[1:-1]+padded[2:]+2)//4)
        if len(groups) < 4:
            return None
        return len(groups), vertical, ends, total >= valid*384

    x, y = axis(False), axis(True)
    return y if not x or (y and y[0] > x[0]) else x


def _gradient_tiles(model, hashes, xs, ys, widths, heights):
    _, vertical, ends, dark = model
    w, h = widths.sum(), heights.sum()
    cx, cy = 2*xs+widths, 2*ys+heights
    if vertical:
        pos = (cy*len(ends[0])//(2*h))[:, None]
        mix = (cx*16//w)[None, :, None]
    else:
        pos = (cx*len(ends[0])//(2*w))[None, :]
        mix = (cy*16//h)[:, None, None]
    base = (ends[0][pos]*(32-mix)+ends[1][pos]*mix+16)//32
    ink = base//5 if dark else 255-(255-base)//5
    strength = np.array([1, 2, 5, 8, 9, 8, 5, 2, 1])[9*cy//(2*h), None]
    amount = (np.array([0, 5, 10, 15, 20, 27, 35, 48])[hashes % 8]*strength//9)[:, :, None]
    return ((base*(100-amount)+ink*amount+50)//100).astype(np.uint8)


def _panel_tiles(parts, hashes, xs, ys, widths, heights, step):
    # Weight each synthetic panel by its overlap with the tile and a small halo.
    halo = max(1, min(8, step//3))
    sums = np.zeros((*hashes.shape, 3), dtype=np.int64)
    total = np.zeros(hashes.shape, dtype=np.int64)
    for x, y, right, bottom, colors in parts:
        dx = np.minimum(xs+widths+halo, right) - np.maximum(xs-halo, x)
        dy = np.minimum(ys+heights+halo, bottom) - np.maximum(ys-halo, y)
        rect = np.ix_(dy > 0, dx > 0)
        area = dy[dy > 0, None] * dx[dx > 0]
        code = hashes[rect]
        index = np.array([0, 1, 1, 2, 2, 3, 4, 5])[code % 8] if len(colors) == 6 else code % len(colors)
        sums[rect] += np.asarray(colors)[index, :3]*area[:, :, None]
        total[rect] += area
    return ((sums+total[:, :, None]//2)//total[:, :, None]).astype(np.uint8)


def _text_layout(rgb):
    model = _edge_model(rgb)
    if model:
        return model, None
    words = rgb[:, :, 0].astype(np.uint32)
    for channel in (1, 2):
        words <<= 8
        words |= rgb[:, :, channel]
    rows = _bands(words)
    if rows is None:
        return None
    parts = []
    for y, bottom in zip(rows, rows[1:]):
        cols = _bands(words[y:bottom].T)
        if cols is None or len(parts) + len(cols) - 1 > 64:
            return None
        for x, right in zip(cols, cols[1:]):
            parts.append((x, y, right, bottom))
    if len(parts) == 1:
        return None
    palettes = [_auto(rgb[y:bottom, x:right]) for x, y, right, bottom in parts]
    if not any(len(p) > 1 for p in palettes):
        return None
    corner = tuple(rgb[0, 0])
    if (words[[0, -1]][:, [0, -1]] == words[0, 0]).all():
        if all(p[0][:3] == corner for p in palettes):
            return None
        if len(rows) == 2 and (words[[0, -1]] == words[0, 0]).all():
            return None

    def snap(v, limit, q):
        return limit if v == limit else min(limit, q*((v+q//2)//q))

    h, w = words.shape
    return None, [(snap(x,w,32), snap(y,h,8), snap(right,w,32), snap(bottom,h,8), colors)
                  for (x,y,right,bottom), colors in zip(parts, palettes)]


def _hash_grid(cols, rows, seed):
    # uint32 overflow is intentional, matching JS Math.imul and unsigned shifts.
    x = np.arange(cols, dtype=np.uint32) ^ np.uint32(seed[0])
    y = np.arange(rows, dtype=np.uint32) ^ np.uint32(seed[1])
    n = (x * np.uint32(0x45D9F3B)) ^ (y[:, None] * np.uint32(0x27D4EB2D))
    n = (n ^ (n >> 16)) * np.uint32(0x7FEB352D)
    n = (n ^ (n >> 15)) * np.uint32(0x846CA68B)
    return n ^ (n >> 16)


def _synthetic(colors, widths, heights, step, seed):
    rows, cols = len(heights), len(widths)
    if len(colors) == 1:
        return np.broadcast_to(np.asarray(colors, dtype=np.uint8), (rows, cols, 4))
    grid = _hash_grid(cols, rows, seed)
    if len(colors) == 8:
        return np.asarray(colors, dtype=np.uint8)[grid % 8]

    h = int(sum(heights))
    coarse = step > h/3
    result = np.empty((rows, cols, 4), dtype=np.uint8)
    above = [None] * cols
    for row, hashes in enumerate(grid):
        offset = (row*step + int(heights[row])/2)/h - .5
        bias = .21 * math.cos(2 * math.pi * offset)
        left = None
        for col, code in enumerate(hashes.tolist()):
            noise = code / 4294967296
            score = .035 + .78*noise if coarse else noise + bias
            i = bisect_right(_THRESHOLDS, score)
            color = colors[i]
            up = above[col]
            if color in (left, up) and (coarse or left == up or code % 3):
                direction = 1 if code & 256 else -1
                for j in (i+direction, i-direction):
                    if 0 <= j < len(colors) and colors[j] not in (left, up):
                        color = colors[j]
                        break
            result[row, col] = left = above[col] = color
    return result


def _classic(pixels, xs, ys, widths, heights):
    sums = np.add.reduceat(pixels, ys, axis=0, dtype=np.uint64)
    sums = np.add.reduceat(sums, xs, axis=1)
    sizes = heights[:, None] * widths
    rgb = np.rint(sums / sizes[:, :, None]).astype(np.uint8)
    return np.pad(rgb, ((0, 0), (0, 0), (0, 1)), constant_values=255)


def _paint(target, block_size, colors, seed, classic_pixels=None, layout=None):
    h, w, channels = target.shape
    step = min(int(block_size), max(h, w))
    xs, ys = np.arange(0, w, step), np.arange(0, h, step)
    widths, heights = np.diff(xs, append=w), np.diff(ys, append=h)
    if classic_pixels is not None:
        tiles = _classic(classic_pixels, xs, ys, widths, heights)
    elif layout:
        model, parts = layout
        hashes = _hash_grid(len(xs), len(ys), seed)
        if model:
            rgb = _gradient_tiles(model, hashes, xs, ys, widths, heights)
        else:
            rgb = _panel_tiles(parts, hashes, xs, ys, widths, heights, step)
        tiles = np.pad(rgb, ((0, 0), (0, 0), (0, 1)), constant_values=255)
    else:
        tiles = _synthetic(colors, widths, heights, step, seed)
    target[:] = np.repeat(np.repeat(tiles[:, :, :channels], heights, axis=0),
                          widths, axis=1)


def mosaic(image, regions, *, block_size=16, palette="auto", mode="synthetic"):
    """Return a new redacted Pillow image or uint8 RGB/RGBA array.

    Each region is (x, y, width, height) or a mapping with those keys and
    optionally a two-integer seed. Coordinates are relative to the top left.
    Later rectangles overwrite overlaps, always sampling the original input.
    Set palette="text" to separate panels and estimate smooth backgrounds. This can
    reveal layout and colors. It does not locate text or extend the selection.
    """
    source = _array(image)
    if mode not in ("synthetic", "classic"):
        raise ValueError("Expected 'synthetic' or 'classic'")
    if not _integer(block_size) or not 2 <= block_size <= 2**53-1:
        raise ValueError("block_size must be an integer between 2 and 2**53-1")
    text = isinstance(palette, str) and palette == "text"
    fixed = None if text else _palette(palette)
    rectangles = [_region(r, source.shape[1], source.shape[0]) for r in regions]
    if not rectangles:
        raise ValueError("Provide at least one region")
    output = source.copy()
    for rect, seed in rectangles:
        target = output[rect]
        if mode == "classic":
            _paint(target, block_size, None, None, _opaque(source[rect]))
            continue
        seed = seed or new_seed()
        pixels = None if fixed else _opaque(source[rect])
        layout = _text_layout(pixels) if text else None
        _paint(target, block_size, None if layout else fixed or _auto(pixels), seed, layout=layout)
    return Image.fromarray(output) if isinstance(image, Image.Image) else output
