# OMosaic JavaScript

[English](README.md) · **简体中文**

OMosaic 处理截图中手动框选的文字，不定位文字，也不评估人脸、照片、二维码等信息能否还原。此版本无外部依赖，尚未发布到 npm。

## 浏览器

使用普通 script 标签加载 `omosaic.js`。示例需要已绘制原图、至少 100 × 40 像素的 canvas。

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

包使用 CommonJS。在 `"type": "module"` 项目中单独复制文件时，将其命名为 `omosaic.cjs` 并从该路径导入。类型声明为 `omosaic.d.ts`，改名时对应使用 `omosaic.d.cts`。

## API

- `mosaic(image, options)` 接收已解码、紧密排列且未预乘透明度的 RGBA8 字节，支持 Uint8Array、Buffer 和 Uint8ClampedArray。返回新对象，含 width、height 和类型为 Uint8ClampedArray 的 data。选区外保留原像素和隐藏 RGB，选区内将透明像素叠在白底上，输出不透明色块。
- `regions` 至少提供一个图内矩形。按左上角为原点填写整数 x、y、width、height，宽高为正。每个选区都从原图读取，重叠时后画的覆盖前一个。
- `mode` 默认 `synthetic`，传统对照 `classic` 始终计算原图每格 RGB 均值。`blockSize` 是至少 2 的整数，默认 16，边缘裁切。
- 网页默认 `palette: 'text'`。先根据外沿估计渐变，再尝试区分纯色面板和间隔。面板边界粗略对齐，交界色块混合相邻合成色。整框重绘，较小的面板和噪声可能导致退回整框取色。请留出干净边缘，布局、宽度和局部颜色仍可能泄漏线索。
- 库默认 `palette: 'auto'`，根据整框颜色推断色板。固定配色 `{base, ink}` 使用两个独立于原文的 #rrggbb 颜色。
- `newSeed()` 返回两个无符号 32 位整数。默认每个选区独立随机，可传入 `region.seed` 复验图案。
- `tones({base, ink})` 返回六档 RGBA 色阶。`paletteOf(crop)` 估算整框色板，可作为 `options.palette` 缓存并用于所有选区。图片或取色范围变化后应重新计算，缓存仍保留原图色差信息。
- `paletteOf(crop, 'text')` 返回色板或布局对象。只在同一库实例上对同一裁片复用。
- 调用方应限制不可信图片大小，覆盖敏感内容和压缩痕迹，检查边缘并删除文件元数据。

在本目录执行 `npm test`，可以验证 v5 测试向量的 RGBA 字节 SHA-256。

## 许可协议

[MIT](LICENSE) © 2026 OMosaic contributors。分发本库的副本或实质性部分时，请保留版权及许可声明。
