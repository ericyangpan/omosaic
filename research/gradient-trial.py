"""Paired 16-way synthetic gradient trials. Run with python3 -B research/gradient-trial.py."""
import io
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONT = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'


def predict():
    # Separate scoring process receives shuffled tile RGBs and candidate references
    # only. Each observation is classified independently, ties go to index zero.
    with np.load(io.BytesIO(sys.stdin.buffer.read())) as d:
        ref, observed = d['ref'], d['observed']
    print(json.dumps([[int(np.argmin(np.sum((r-x)**2, axis=1))) for x in group]
                      for r, group in zip(ref, observed)]))


def render(text, axis, jpeg):
    w, h = 384, 128
    x = np.linspace(0, 1, w if axis == 'x' else h)
    rgb = [112, 167, 212] + x[:, None]*[122, 74, 36]
    img = Image.fromarray(np.broadcast_to(rgb if axis == 'x' else rgb[:, None, :],
                                          (h, w, 3)).astype(np.uint8))
    ImageDraw.Draw(img).text((192, 64), text, font=ImageFont.truetype(FONT, 72),
                             anchor='mm', fill='#10395f')
    if jpeg:
        buf = io.BytesIO()
        img.save(buf, 'JPEG', quality=jpeg)
        img = Image.open(buf)
    return np.asarray(img)


def evaluate(version, number, axis, jpeg):
    from omosaic import mosaic
    rng = np.random.default_rng(number)
    seeds = rng.integers(0, 2**32, size=(16, 16, 9, 2)).tolist()
    codes = rng.choice(np.arange(100000, 1000000), size=(16, 16), replace=False)
    orders = np.array([rng.permutation(16) for _ in range(16)])
    ref, observed, distinct = [], [], []
    for bank, labels, order in zip(seeds, codes, orders):
        templates, tasks, common = [], [], set()
        for seed_list, label in zip(bank, labels):
            source = render(str(label), axis, jpeg)

            def sample(seed):
                region = dict(x=0, y=0, width=384, height=128, seed=seed)
                out = mosaic(source, [region], block_size=16, palette='text')
                return out[::16, ::16].flatten()

            templates.append(np.mean([sample(seed) for seed in seed_list[:8]], axis=0))
            tasks.append(sample(seed_list[8]))
            common.add(sample([23, 71]).tobytes())
        ref.append(templates)
        observed.append(np.array(tasks)[order])
        distinct.append(len(common))
    data = io.BytesIO()
    np.savez(data, ref=ref, observed=observed)
    pred = json.loads(subprocess.check_output([sys.executable, '-B', __file__, 'predict'],
                                              input=data.getvalue()))
    return dict(version=version, rng=number, axis=axis, jpeg=jpeg, n=256,
                hits=int((pred == orders).sum()), distinct=distinct,
                predictions=pred, answers=orders.tolist())


if __name__ == '__main__':
    if len(sys.argv) == 1:
        rows = []
        for version in ('0.3.0', '0.4.0'):
            raw = subprocess.check_output([sys.executable, '-B', __file__, version])
            rows.extend(json.loads(raw))
        (ROOT/'research/gradient-scores.json').write_text(json.dumps(rows)+'\n')
    elif sys.argv[1] == 'predict':
        predict()
    else:
        version = sys.argv[1]
        wheel = ROOT/f'packages/python/dist/omosaic-{version}-py3-none-any.whl'
        assert wheel.is_file()
        sys.path.insert(0, str(wheel))
        results = []
        for number, axis, jpeg in [(735901, 'x', None), (735901, 'y', None),
                                   (298415, 'x', None), (298415, 'y', None),
                                   (298415, 'x', 70)]:
            r = evaluate(version, number, axis, jpeg)
            print(version, number, axis, jpeg, r['hits'], sum(r['distinct']), file=sys.stderr)
            results.append(r)
        print(json.dumps(results))
