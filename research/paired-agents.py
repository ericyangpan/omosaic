"""Generate anonymous reviewer packs or check dependence on candidate text."""
import argparse
import hashlib
import io
import json
import secrets
import subprocess
import sys
from functools import partial
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
KINDS = ['horizontal', 'vertical', 'jpeg70', 'fixed', 'variable', 'large']
BOLD = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
PLAIN = '/System/Library/Fonts/Supplemental/Arial.ttf'


def questions():
    seen = set()
    rows = []
    for kind in KINDS:
        letters = kind in ('fixed', 'variable')
        for i in range(60):
            options = []
            while len(options) < (1 if i < 10 else 16):
                symbols = 'ABCDEFGHJKLMNPQRSTUVWXYZ' if letters else '0123456789'
                value = ''.join(secrets.choice(symbols) for _ in range(3 if kind == 'large' else 6))
                if value not in seen:
                    seen.add(value)
                    options.append(value)
            answer = secrets.choice(options)
            if kind == 'large':
                w, h, font = 780, 400, 320
            elif letters:
                w, h, font = 352, 160, [28, 32, 36][i % 3]
            else:
                w, h, font = 384, 128, 72
            rows.append(dict(kind=kind, width=w, height=h, font=font,
                             block=11 if kind == 'large' else 16,
                             options=options if i >= 10 else None, answer=answer,
                             seed=[secrets.randbits(32), secrets.randbits(32)]))
    secrets.SystemRandom().shuffle(rows)
    for i, row in enumerate(rows):
        row['id'] = f'{i+1:03d}'
    return rows


def study_wheel(version):
    # Preserve the exact wheel digest recorded before the license metadata update.
    folder = ROOT / ('research/wheels' if version == '0.4.0' else 'packages/python/dist')
    return folder / f'omosaic-{version}-py3-none-any.whl'


def source(row):
    w, h, size, s, kind = (row[k] for k in ('width', 'height', 'font', 'answer', 'kind'))
    if kind in ('fixed', 'variable'):
        img = Image.new('RGB', (w,h), '#eeeff2')
        c = ImageDraw.Draw(img)
        c.rectangle((0,0,223,63), fill='white')
        font = ImageFont.truetype(PLAIN, size)
        c.text((24,44), 'FLIGHT', font=font, anchor='ls', fill='#161a22')
        width = 256 if kind == 'fixed' else int(np.ceil(c.textlength(s,font=font)))+48
        c.rectangle((w-width,96,w-1,159), fill='#a4ec77')
        c.text((w-width+24,140), s, font=font, anchor='ls', fill='#161a22')
    else:
        vertical = kind == 'vertical'
        x = np.linspace(0,1,h if vertical else w)
        rgb = [112,167,212]+x[:,None]*[122,74,36]
        img = Image.fromarray(np.broadcast_to(rgb[:,None,:] if vertical else rgb,(h,w,3)).astype(np.uint8))
        font = ImageFont.truetype(BOLD, size)
        ImageDraw.Draw(img).text((w//2,h//2),s,font=font,anchor='mm',fill='#10395f')
        if kind == 'jpeg70':
            buf = io.BytesIO()
            img.save(buf,'JPEG',quality=70)
            img = Image.open(buf)
    return img


def library(version):
    classic = version == 'classic'
    if classic:
        version = '0.4.0'
    wheel = study_wheel(version)
    sys.path.insert(0, str(wheel))
    import omosaic
    assert str(wheel) in omosaic.__file__
    render_mode = 'classic' if classic else 'synthetic'
    return partial(omosaic.mosaic, mode=render_mode), hashlib.sha256(wheel.read_bytes()).hexdigest()


def render(mosaic, row):
    img = source(row)
    region = dict(x=0, y=0, width=img.width, height=img.height, seed=row['seed'])
    return mosaic(img, [region], palette='text', block_size=row['block'])


def distinct_outputs(version, rows, base):
    mosaic, digest = library(version)
    record = json.loads((base/'manifest.json').read_text())[version]
    assert digest == record['wheel']
    counts = {}
    for row, expected in zip(rows, record['images']):
        if not row['options']:
            continue
        outputs = set()
        for option in row['options']:
            result = render(mosaic, dict(row, answer=option))
            if option == row['answer']:
                png = io.BytesIO()
                result.save(png, 'PNG')
                assert hashlib.sha256(png.getvalue()).hexdigest() == expected
            outputs.add(hashlib.sha256(result.tobytes()).digest())
        counts[row['id']] = len(outputs)
    return counts


def pack(folder, version, rows):
    mosaic, digest = library(version)
    folder.mkdir()
    public, hashes = [], []
    for row in rows:
        result = render(mosaic, row)
        path = folder/(row['id']+'.png')
        result.save(path)
        hashes.append(hashlib.sha256(path.read_bytes()).hexdigest())
        public.append({k:v for k,v in row.items() if k not in ('answer','seed')})
    (folder/'questions.json').write_text(json.dumps(public))
    return dict(wheel=digest,images=hashes)


if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[2] in ('distinct', 'worker'):
        base = Path(sys.argv[1])
        rows = json.loads((base/'key.json').read_text())
        if sys.argv[2] == 'distinct':
            print(json.dumps(distinct_outputs(sys.argv[3], rows, base)))
        else:
            print(json.dumps(pack(base/sys.argv[3], sys.argv[4], rows)))
    else:
        parser = argparse.ArgumentParser(description=__doc__)
        parser.add_argument('output', type=Path)
        parser.add_argument('replay', type=Path, nargs='?')
        parser.add_argument('--classic', action='store_true', help='Compare classic vs 0.4.0')
        args = parser.parse_args()
        base = args.output
        key = base/'key.json'
        versions = ['classic' if args.classic else '0.3.0', '0.4.0']
        with key.open('x') as f:
            f.write(args.replay.read_text() if args.replay else json.dumps(questions()))
        dirs = ['pack-'+secrets.token_hex(5) for _ in versions]
        procs = [subprocess.Popen([sys.executable,'-B',__file__,str(base),'worker',d,v],
                                  stdout=subprocess.PIPE) for d,v in zip(dirs,versions)]
        manifest = {}
        for v, d, proc in zip(versions,dirs,procs):
            out,_ = proc.communicate()
            assert proc.returncode == 0
            manifest[v] = json.loads(out)
            print(v,base/d,flush=True)
        (base/'manifest.json').write_text(json.dumps(manifest))
