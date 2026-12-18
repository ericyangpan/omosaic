"""Run using the installed wheel or PYTHONPATH=packages/python/src."""
import base64
import hashlib
import io
import json
import random
import shutil
import subprocess
import unittest
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from omosaic import mosaic, new_seed, palette_of, tones

ROOT = Path(__file__).resolve().parents[1]


class OMosaicTests(unittest.TestCase):
    def test_reference_bytes(self):
        cases = json.loads((ROOT / 'tests/v5-vectors.json').read_text())
        for case in cases:
            raw = base64.b64decode(case['rgbaBase64'])
            image = Image.frombytes('RGBA', (case['width'], case['height']), raw)
            options = case['options']
            for mode in ('synthetic', 'classic'):
                with self.subTest(pattern=case['pattern'], mode=mode):
                    out = mosaic(image, options['regions'], mode=mode,
                                 block_size=options['blockSize'], palette=options['palette'])
                    self.assertEqual(hashlib.sha256(out.tobytes()).hexdigest(), case[mode])
                    self.assertEqual(image.tobytes(), raw)

    def test_rgb_and_alpha(self):
        image = Image.new('RGB', (16, 16), '#123456')
        image.info['exif'] = b'private'
        result = mosaic(image, [(0, 0, 16, 16)])
        self.assertEqual(result.mode, 'RGB')
        self.assertNotIn('exif', result.info)
        rgba = np.zeros((32, 33, 4), dtype=np.uint8)
        rgba[:, :, 0] = 77
        output = mosaic(rgba, [(4, 7, 9, 4)])
        self.assertFalse(np.shares_memory(output, rgba))
        self.assertTrue((output[7:11, 4:13] == 255).all())
        output[7:11, 4:13] = rgba[7:11, 4:13]
        np.testing.assert_array_equal(output, rgba)

    def test_fixed_palette_and_reproducibility(self):
        a = np.zeros((42, 91, 3), dtype=np.uint8)
        colors = dict(base='#336699', ink='#ffffff')
        area = dict(x=0, y=0, width=91, height=42, seed=new_seed())
        out = mosaic(a, [area], palette=colors)
        other = mosaic(255-a, [area], palette=tones(**colors))
        np.testing.assert_array_equal(out, other)
        del area['seed']
        self.assertFalse(np.array_equal(mosaic(a, [area], palette=colors),
                                        mosaic(a, [area], palette=colors)))

    def test_validation(self):
        image = Image.new('RGB', (20, 12))
        valid = [(0, 0, 10, 10)]
        for regions in [[], [(0, 0, 10, 13)], [(-1, 1, 3, 3)], [(0, 0, 1.5, 1)],
                        [dict(x=0, y=0, width=20, height=12, seed=[-1, 0])]]:
            with self.assertRaises(ValueError):
                mosaic(image, regions)
        for options in [dict(block_size=1), dict(block_size=True), dict(mode='other'),
                        dict(palette={'base':'#fff'}), dict(palette=[(1, 2, 3, 0)])]:
            with self.assertRaises(ValueError):
                mosaic(image, valid, **options)
        with self.assertRaises(TypeError):
            mosaic(np.zeros((12, 20, 3)), valid)

    def test_text_backgrounds(self):
        image = np.full((120, 220, 3), [238, 239, 242], dtype=np.uint8)
        image[:48, :170] = 255
        image[72:, 50:] = (164, 236, 119)
        image[12:35, 20:154:7] = 24
        image[85:108, 65:201:7] = 24
        region = dict(x=0, y=0, width=220, height=120, seed=(23, 99))
        out = mosaic(image, [region], palette="text", block_size=13)
        np.testing.assert_array_equal(out[52:65], image[52:65])
        np.testing.assert_array_equal(out[:39, 170:], image[:39, 170:])
        np.testing.assert_array_equal(out[78:, :50], image[78:, :50])
        self.assertTrue((out[78:, 78:, 1] > out[78:, 78:, 0]).all())
        self.assertTrue(1 < int(out[95, 54, 1])-int(out[95, 54, 0]) < 35)
        self.assertGreater(out.min(), 24)
        self.assertFalse(np.array_equal(out, mosaic(image, [region], block_size=13)))

    def test_png_transparent_color_key(self):
        image = Image.new('RGB', (36, 24), 'red')
        image.putpixel((35, 23), (0, 0, 255))
        buf = io.BytesIO()
        image.save(buf, format='PNG', transparency=(255, 0, 0))
        for mode in ('classic', 'synthetic'):
            with Image.open(buf) as source:
                out = mosaic(source, [(0, 0, 16, 16)], palette='text', mode=mode)
                self.assertEqual(out.mode, 'RGBA')
                self.assertEqual(out.getpixel((0, 0)), (255, 255, 255, 255))
                self.assertEqual(out.getpixel((17, 0)), (255, 0, 0, 0))
                self.assertEqual(out.getpixel((35, 23)), (0, 0, 255, 255))

    @unittest.skipUnless(shutil.which('node'), 'Cross-language parity check requires Node.js')
    def test_js_parity(self):
        rng = random.Random(1305)
        cases = []
        for i in range(60):
            w, h = rng.randrange(25, 126), rng.randrange(19, 66)
            if i % 3 == 0:
                image = Image.frombytes('RGBA', (w, h), rng.randbytes(4*w*h))
            else:
                image = Image.new('RGB', (w,h), tuple(rng.randbytes(3)))
                ImageDraw.Draw(image).text((3, 4), '01826', fill=tuple(rng.randbytes(3)))
                if i % 3 == 1:
                    jpeg = io.BytesIO()
                    image.save(jpeg, format='JPEG', quality=rng.randrange(30, 95))
                    image = Image.open(jpeg)
                image = image.convert('RGBA')
            regions = [dict(x=x, y=y, width=w-x-i%4, height=h-y-i%5,
                            seed=[rng.getrandbits(32), rng.getrandbits(32)])
                       for x,y in [(0,0),(4,7)]]
            cases.append(dict(width=w, height=h, data=base64.b64encode(image.tobytes()).decode(),
                              regions=regions, blockSize=rng.choice([2, 5, 12, 22, 100]),
                              palette='auto' if i % 5 else dict(base='#fffff1', ink='#010203')))
        for i in range(24):
            image = Image.new('RGBA', (222, 125), (238, 239, 242, 255))
            draw = ImageDraw.Draw(image)
            draw.rounded_rectangle((0, -10, 175, 49), radius=i, fill='white')
            draw.rounded_rectangle((40, 72, 221, 140), radius=i, fill=(164, 236, 119, 255))
            draw.text((12, 13), 'Number 012', fill='#161a22')
            draw.text((56, 88), 'Number 345', fill='#161a22')
            cases.append(dict(width=222, height=125, data=base64.b64encode(image.tobytes()).decode(),
                              regions=[dict(x=2, y=3, width=218, height=119, seed=[4294967295,i])],
                              blockSize=2+i, palette='text'))
        for i in range(8):
            w, h = 239, 143
            pixels = np.full((h, w, 4), 255, dtype=np.uint8)
            pixels[:, :, 0] = 98 + np.arange(h)[:, None]
            pixels[:, :, 1] = 148 + np.arange(w)//3
            pixels[38:97, 45:185:6] = (16, 57, 95, 255)
            if i % 2:
                pixels[60:, 196:] = (44, 80, 129, 255)
            cases.append(dict(width=w, height=h, data=base64.b64encode(pixels.tobytes()).decode(),
                              regions=[dict(x=0, y=0, width=w, height=h, seed=[7, i])],
                              blockSize=[2, 7, 13, 16, 21, 32, 64, 240][i], palette='text'))
        script = """
        const {mosaic}=require('./packages/javascript');
        const cases=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
        console.log(JSON.stringify(cases.map(({width,height,data,...opts}) =>
          ['synthetic','classic'].map(mode => {
            const image={width,height,data:Buffer.from(data,'base64')};
            return Buffer.from(mosaic(image,{...opts,mode}).data).toString('base64');
          }))));
        """
        js = json.loads(subprocess.check_output(['node', '-e', script], cwd=ROOT,
                                                input=json.dumps(cases).encode()))
        for i, (case, expected) in enumerate(zip(cases, js)):
            raw = base64.b64decode(case['data'])
            image = np.frombuffer(raw, dtype=np.uint8).reshape(case['height'], case['width'], 4)
            for mode, data in zip(('synthetic', 'classic'), expected):
                with self.subTest(case=i, mode=mode):
                    output = mosaic(image, case['regions'], block_size=case['blockSize'],
                                    palette=case['palette'], mode=mode)
                    self.assertTrue(output.tobytes() == base64.b64decode(data))
            whole = dict(x=0, y=0, width=case['width'], height=case['height'], seed=(9,8))
            np.testing.assert_array_equal(mosaic(image, [whole]),
                                          mosaic(image, [whole], palette=palette_of(image)))


if __name__ == '__main__':
    unittest.main()
