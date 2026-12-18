# OMosaic JavaScript

**English** · [简体中文](README.zh-hans.md)

OMosaic targets text within user-selected screenshot rectangles. It does not locate text or evaluate the recoverability of faces, photos, QR codes or other visual content. This dependency-free package is local and has not been published to npm.

## Browser

Load `omosaic.js` with a classic script tag. Given a canvas that already contains your source image, at least 100 × 40 pixels:

```html
<script src="./omosaic.js"></script>
<script>
  const canvas = document.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const output = OMosaic.mosaic(image, {
    regions: [{x: 0, y: 0, width: 100, height: 40}],
    blockSize: 8,
    palette: 'text'
  });
  ctx.putImageData(new ImageData(output.data, output.width, output.height), 0, 0);
</script>
```

## Node.js 20+

```js
const {mosaic} = require('./omosaic.js');
const image = {width: 100, height: 40, data: new Uint8Array(100 * 40 * 4)};
const output = mosaic(image, {
  regions: [{x: 0, y: 0, width: 100, height: 40}],
  palette: {base: '#ffffff', ink: '#202020'}
});
```

The package uses CommonJS. When copying the single JS file to a Node project with `"type": "module"`, save it as `omosaic.cjs` and import from that path. Types are provided in `omosaic.d.ts` (use `omosaic.d.cts` if renaming to .cjs).

## API

- `mosaic(image, options)` accepts packed unpremultiplied RGBA8 data (Uint8Array, Buffer or Uint8ClampedArray). Decode your files first. Returns a fresh object with width, height and Uint8ClampedArray data. Pixels outside the regions are copied as-is, including invisible RGB. Inside, transparent input is composited over white and output is opaque.
- `regions` is a nonempty list of in-bounds integer rectangles from the top-left. Width and height are positive. Every region uses the original pixels. Later regions overwrite earlier overlaps.
- `mode` defaults to `synthetic`. The `classic` comparison computes each cell's mean RGB.
- `blockSize` is an integer ≥ 2, default 16. Edge cells are clipped.
- `palette: 'text'` matches the editor default. It separates flat panels and preserves solid gaps where detected. It estimates gradients from the outermost pixels only, before attempting panel detection. Leave clean margins around text. Panel boundaries snap to coarse intervals, and neighboring synthetic colors mix within edge tiles. Every rectangle is repainted. Small panels or noisy backgrounds can fall back to a single palette. Layout, widths and local colors may reveal information. Previous benchmarks do not establish recovery rates for gradients.
- `palette` defaults to `auto`, which estimates colors from the selected region and may reveal source-dependent color differences. For independent colors use `{base, ink}` as two #rrggbb strings chosen without sampling the secret. Classic mode always uses source pixels.
- `newSeed()` returns a random pair of uint32 values. Every region gets an independent seed by default. Pass `region.seed` as a pair of uint32s to reproduce a texture in tests.
- `tones({base, ink})` gives the six interpolated RGBA colors. `paletteOf(image)` estimates the automatic palette of a raster.
- For repeated rendering of the same crop, pass the result of `paletteOf(crop)` as `options.palette`. The palette applies to every supplied region. Recompute it when the source or crop changes. Reusing a source-derived palette retains its color leakage risk.
- For the text mode cache, call `paletteOf(crop, 'text')`. Reuse the returned color array or opaque layout only for the same crop, within the same library instance.
- The caller is responsible for covering all sensitive content including compression artifacts, selecting safe bounds, stripping file metadata and limiting untrusted input sizes.

Run `npm test` in this directory inside the source checkout. The regression tests compare SHA-256 of the RGBA bytes with v5 reference results.

## License

[MIT](LICENSE) © 2026 OMosaic contributors. Include the copyright and permission notices in copies or substantial portions of the library.
