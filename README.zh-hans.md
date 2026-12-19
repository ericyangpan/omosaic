<p align="center"><img src="docs/assets/omosaic.png" alt="OMosaic" width="100%"></p>

<p align="center"><strong>用合成马赛克遮盖截图里的文字。</strong><br>保留聊天气泡的底色和消息之间的空隙。</p>

<p align="center">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/license-MIT-11795f"></a>
  <img alt="Version 0.4.0" src="https://img.shields.io/badge/version-0.4.0-2859fa">
  <img alt="Browser and Node.js 20+" src="https://img.shields.io/badge/JavaScript-browser%20%7C%20Node.js%2020%2B-243552">
  <img alt="Python 3.9+" src="https://img.shields.io/badge/Python-3.9%2B-3475a6">
  <img alt="Local processing" src="https://img.shields.io/badge/processing-local-11795f">
</p>

<p align="center"><a href="README.md">English</a> · <b>简体中文</b></p>
<p align="center"><a href="https://omosaic.yangpan.com/">在线体验</a> · <a href="#快速上手">快速上手</a> · <a href="packages/javascript/README.zh-hans.md">JavaScript</a> · <a href="packages/python/README.zh-hans.md">Python</a> · <a href="compare/README.zh-hans.md">盲测报告</a> · <a href="llms.zh-hans.txt">Agent 文档</a> · <a href="#许可协议">许可协议</a></p>

传统马赛克按格子取平均色，笔画密集的地方往往更深。OMosaic 为每个选区独立生成图案，还可以识别渐变和聊天气泡之间的底色边界。

![同一段聊天，左侧为传统马赛克，右侧为 OMosaic](docs/assets/editor-zh-hans.png)

## 快速上手

打开[在线演示](https://omosaic.yangpan.com/)即可试用。图片在浏览器内处理，Agent 盲测使用图片附件。本机版还支持临时链接。

克隆仓库后，用 Python 3.9 或更高版本启动本机演示，无需安装依赖。

```sh
git clone https://github.com/ericyangpan/omosaic.git
cd omosaic
python3 -B server.py
```

打开 [本机演示](http://127.0.0.1:8731/)，选择示例或上传截图。浏览器首选语言是中文时默认使用简体中文，其他语言默认使用英文。点击页首的语言按钮可切换，浏览器会记住选择。


OMosaic 是面向聊天记录、表单、票据等静态截图的文字打码库，支持浏览器、Node.js 20+ 和 Python 3.9+。演示页面无需构建。

## 保护范围

目标是降低从打码结果中还原框内原文的可能性。人脸、照片、图标、条形码和二维码等图像信息的可恢复性不在保护目标及测试范围内。工具不做 OCR，也不会自动扩大选区。请一次框住完整的敏感字段并留边，检查其他位置的重复内容、框外笔画和压缩痕迹。

| 网页选项 | 库参数 | 适用场景与限制 |
| --- | --- | --- |
| 区分底色（网页默认） | `palette='text'` | 聊天气泡、渐变和插画上的文字。保留部分底色、间隔和布局，可能透露结构及局部色差。 |
| 自动取色（库默认） | `palette='auto'` | v5 整框取色。每个选区只生成一套色板，可能透露整体色差。 |
| 固定配色 | `palette={base, ink}` | 使用与原文无关的预设颜色，整框覆盖。选区位置、尺寸和上下文仍可见。 |

[登机牌渐变示例](https://omosaic.yangpan.com/#ticket-scene)中，「换个原文」会切换航线、城市、姓名和编号。0.4.0 先检查选区外沿的上下、左右两对边。识别到渐变时，仅用选区最外一圈的颜色估计背景，方块明暗由种子和相对高度控制。请留出干净的边缘，尤其是 JPEG 图片。

未检测到渐变时，算法寻找平坦色块的横向和纵向分界。分界两侧各需至少 10 像素深的平坦色块，连续长度至少为 16 像素且不短于当前跨度的 1/8。内部分界的横坐标按 32 像素对齐，纵坐标按 8 像素对齐。相邻合成色在交界的方块内按面积混合。较窄的背景可能被合并。无法分区、单轴超过 32 段或总计超过 64 块时按整个选区取色。

[0.4.0 渐变和宽度盲测](./research/gradient-04.zh-hans.md)包含两版对照、独立测试集、使用限制和复验命令。

[区分底色与 v5 的配对盲测](./research/text-trial.zh-hans.md)显示，气泡随原文伸缩时，底色边界可能透露文字宽度。敏感字段建议用与原文长度无关的固定范围覆盖整个气泡及边界，并选择固定配色。

## Python 库

[安装包](./packages/python/dist/omosaic-0.4.0-py3-none-any.whl) · [Pillow 与 NumPy 示例](./packages/python/README.zh-hans.md) · [源码](./packages/python/src/omosaic/)

在项目根目录安装，依赖为 Pillow 与 NumPy。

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

选区按左上角的 x、y、宽度、高度填写，需完全在图内。网页的「接入 OMosaic」可按当前选区、色块大小与配色生成 Python 代码。图案默认随机，跨语言复验时需使用相同的解码像素、参数和选区种子。

安装 Pillow 和 NumPy 后，在项目根目录运行 `PYTHONPATH=packages/python/src python3 -B tests/test_python.py` 验证源码与 v5 测试向量。去掉 `PYTHONPATH=packages/python/src` 可验证已安装的包。环境中有 Node.js 时还会对比两种实现的输出。可用 `python3 -m pip wheel --no-deps -w packages/python/dist ./packages/python` 从源码构建 wheel。

## JavaScript 库

[独立源码](./packages/javascript/omosaic.js) · [类型声明](./packages/javascript/omosaic.d.ts) · [调用示例与参数](./packages/javascript/README.zh-hans.md) · [Agent 入口](./llms.zh-hans.txt)

在项目根目录可运行以下 CommonJS 示例。输入为解码后的 RGBA 字节，返回新图像。浏览器也可通过普通 script 标签加载 omosaic.js，使用 OMosaic.mosaic。

```js
const { mosaic } = require('./packages/javascript');
const image = { width: 128, height: 48, data: new Uint8Array(128 * 48 * 4) };
const result = mosaic(image, {
  regions: [{ x: 0, y: 0, width: 128, height: 48 }],
  blockSize: 12,
  palette: 'text'
});
```

运行 `node --test tests/core.test.mjs` 验证 [v5 参考向量](./tests/v5-vectors.json)、重叠选区、透明度、固定配色和参数校验。向量的 rgbaBase64 字段包含完整输入字节，摘要使用行优先 RGBA8 输出字节的 SHA-256。可用 `tsc --noEmit --strict --target es2022 --module node16 tests/types.ts` 检查类型（TypeScript 5.7+）。

## 本机运行选项

浏览器打开 [OMosaic](http://127.0.0.1:8731/)。可用 `python3 server.py 8800` 改端口。停止服务会清空所有临时图片。直接打开 [index.html](./index.html) 也可使用图片编辑和附件盲测。

## 使用

- 支持 PNG、JPEG、WebP 和浏览器可解码的 AVIF，最多 1,600 万像素、单边不超过 16,384 像素。透明像素合成到白底。
- 手机上，滑过预览图可以继续浏览页面。轻点预览、框选或「全屏编辑」进入编辑，上传后自动进入。竖屏截图按可用宽度显示，单指拖动框选，双指捏合缩放或平移。选「移动」可单指平移。点「完成」保留选区、图案与撤销历史，回到原浏览位置。
- 切换「传统」或「合成」预览时，Agent 盲测的图片类型跟随选择。「上下对比」保留当前盲测类型。也可在盲测区单独切换，预览不受影响。
- 在任一侧拖动框选，或点击「框选」右侧箭头输入原始像素坐标。点击选区数量可编辑或删除单独选区。放大后可启用平移。支持多个区域、撤销和重做。按住「按住看原图」可核对答案。改变缩放比例不影响下载分辨率。
- 传统版把选区内每格替换为各通道的均值。合成版在选定的背景分区或整个选区内计算明暗过渡并生成图案。两者均按框选顺序绘制。后一个矩形覆盖重叠部分。
- 示例每次载入重新生成隐藏字段。「换个原文」保留选区，默认同时更换原文和图案。开启「锁定图案」后，换原文时保留随机种子，自动取色仍可能随内容变化。「换个图案」可随时单独更换种子。换原文和换图案都支持撤销、重做。
- 「接入 OMosaic」中的代码同步选区、色块大小和配色，省略随机种子。对比同一题时请在换原文之前生成两份题图。

## 配色和图案

- 点击「合成马赛克」旁的「区分底色」可以切换配色。固定配色支持浅色、深色、浅绿预设或自定义底色与文字色，所有合成选区共用这套颜色。在本页更换图片时保留设置，刷新后恢复「区分底色」。
- 固定配色沿用六档过渡和随机图案，框内合成像素与原图像素无关。建议用预设或已知的界面颜色，避免从敏感区域手动取色。
- 每个选区独立生成随机种子。查看原图、调整缩放、下载和生成盲测图会保留当前图案。更改格子大小后再调回原值，原图案会恢复。
- 点击「换个图案」同时更换全部合成选区的随机种子，传统版保持不变。支持撤销和重做。已经生成的盲测链接和已下载的文件不随之更新。
- 自动取色时，常见文字截图按底色和归一化前景色合成最多六档明暗。遇到类似 JPEG 的细碎色差时，v5 会合并相近底色，按高对比像素的整体颜色估计文字色。过渡色可以是原图中没有的 RGB。多色背景使用粗略的整区色板。纯色区域保持纯色。格子很少或对比度很低时，图案变化可能不明显。
- 整框自动取色或固定配色下，固定种子、选区和格子大小时，重排框内像素不会改变合成图。「区分底色」会使用背景边界的位置，不满足整框重排不变性。v5 实验结果仅对应报告中的配色方式。高敏感信息建议使用与内容无关的不透明遮盖。

## Agent 盲测

在「Agent 盲测」选择一种结果，生成并复制提示词。使用两个独立的新会话分别测试传统版与合成版。每份提示词含原始尺寸、左上角为原点的像素矩形和单图测试要求。提示词不标注算法。核对完整命中、部分命中、错误与弃答，单独记录仅凭上下文就能猜出的内容。

内置示例出题时分配题号，可在「盲测记录」按题号下载原题图、查看答案。自定义选区显示当时的原图裁片。记录只在当前页面内存中保留，刷新后清空。上传图片不纳入盲测记录。

- 默认使用图片附件，不创建链接。同机服务仅监听 IPv4 回环地址。主动点击「本机链接」时，仅将所选结果 PNG 送入本机服务内存。随机链接 30 分钟后失效，可以在生成窗口或本页「管理本机链接」中提前撤销，刷新后管理列表清空。每次生成独立链接，关闭窗口或更换图片不会撤销既有链接。单图上限 32 MiB，最多 64 份，总计 128 MiB。
- 无法访问本机地址的 Agent 可用「图片附件」模式，发送对应提示词和盲测 PNG。Agent 是否会把图片传到云端取决于所用工具和设置。请只使用虚构或获授权的图片。
- 持有链接并能访问本机服务的程序可以取图。盲测提示词只约束测试方式，无权限制其他程序访问本地文件或编辑页。需要隔离时请仅向独立会话提供打码附件。

选区不会自动外扩。JPEG 压缩痕迹、选区尺寸、二维码、条形码和周围文字都可能泄露内容。可参考[技术调研与实验](./research/text-redaction.zh-hans.md)。

## 发布与回归测试

在项目根目录运行 `python3 -B tests/test_release.py`，检查独立下载文件的许可声明，并核对公开下载的 wheel 和 Python 源码是否一致。

装有 Chrome 且 Node.js 可加载 Playwright 时，在项目目录运行 `node tests/original-colors.cjs`。测试核对预览、下载和盲测 PNG 的一致性，以及随机换图案、撤销、过渡色、纯色和像素重排。本机服务运行时可用 `node tests/landing.cjs` 检查首页示例、开发者代码、盲测链接和手机切换。运行 Demo 本身无需 Playwright。

运行 `node tests/fixed-palette.cjs` 检查配色切换、导出、盲测附件和窄屏布局。运行 `node research/fixed-palette.cjs` 复验 [24 组 JPEG 配色](./research/fixed-palette.json)。

本机服务运行时可用 `node tests/reroll.cjs` 检查调色板缓存与失效、图案锁定、旧题和答案、上传图片隔离及刷新行为。

运行 `node tests/language.cjs` 检查双语切换，用 `node tests/recovery.cjs` 检查加载失败后的重试。运行 `node tests/mobile.cjs` 验证触控、竖屏编辑、手机图库默认聚焦、原题翻页和开发文档的按需加载。运行 `node tests/responsive.cjs` 检查中英文界面的触控区域、屏幕旋转、图库缩放和题目选择。将 `WEBKIT_PATH` 设为 Playwright 的 WebKit 可执行文件路径，可在 WebKit 中运行此测试。浏览器测试默认使用 `http://127.0.0.1:8731/`，也可用 `OMOSAIC_URL` 指定以斜杠结尾的本地服务地址。

验证发布包时，运行 `wrangler dev --local --host localhost --port 8745`，再在另一个终端运行 `node tests/cache.cjs`。此测试检查带版本号的资源是否启用了长期缓存，以及连续切题时是否重复下载站点图标。

## 批量盲测

首页的[算法对比](https://omosaic.yangpan.com/#summary)展示 Sealpixel 与 OMosaic 的跨气泡处理效果。[完整图库](https://omosaic.yangpan.com/#gallery)和[逐题查看](https://omosaic.yangpan.com/#inspect)按需加载。可直接分享[跨气泡示例](https://omosaic.yangpan.com/#gallery-span)或[第 083 题](https://omosaic.yangpan.com/#case-083)。

[首页盲测结果](https://omosaic.yangpan.com/#benchmark)来自[五组独立 Agent 实验](./compare/README.zh-hans.md)。默认统计全部 360 题。OMosaic 在 300 道十六选一中命中 26 道，其中 24 道标记为猜测，60 道无候选题全部弃答。CSV 包含全体、常规字号和六个场景的分组成绩。各组有重叠，不能直接相加。

[传统马赛克与 OMosaic 0.4.0 独立 Agent 盲测](./research/classic-04.zh-hans.md)使用相同的 360 张模拟截图。含超大字时，传统组在 60 道无候选题中全部还原，合成组全部弃答。十六选一分别命中 300/300 和 7/300，合成组的 7 次命中均标为猜测。这组历史测试的题目和候选参考信息与首页五组实验不同，成绩不能直接比较。另见[汇总评分](./research/classic-04/scores.json)和[两组答卷与复验数据](./research/classic-04/)。

[0.3.0 与 0.4.0 的独立 Agent 盲测](./research/paired-agents.zh-hans.md)分别统计无候选还原、十六选一命中、猜测和弃答，附固定图案下的逐题像素对照。另见[渐变与气泡宽度自动识别测试](./research/gradient-04.zh-hans.md)。

[v5 的 JPEG 对照和盲测结果](./research/v5.zh-hans.md)包含两位 Agent 的独立答题记录、固定种子检查和多轮自动识别。历史报告见 [v4](./research/v4.zh-hans.md)、[v3](./research/v3.zh-hans.md)、[v2](./research/v2.zh-hans.md) 和 [v1](./research/batch.zh-hans.md)。

[全部研究报告](research/README.zh-hans.md)

## 许可协议

**[MIT](LICENSE) © 2026 OMosaic contributors。** 适用于 OMosaic 自有的 JavaScript 和 Python 库、演示网站、文档及测试代码，另有标注的文件除外。可商用、修改和集成到闭源产品。分发副本或实质性部分时须保留版权与许可声明。OMosaic 名称与标志的商标权不在本许可范围内。

### 第三方对比算法

编辑器和两个算法包均不包含以下第三方内核。网页展示预生成的图片，只有重新构建对照实验时才会获取上游源码。

| 项目 | 实验所用版本的协议 | 授权范围 |
| --- | --- | --- |
| Screenwide | [GPL-3.0-or-later](compare/study/licenses/Screenwide-GPL-3.0.txt) | 包括仓库中的 [Rust 着色器适配文件](compare/study/host.rs)。 |
| Sealpixel | [BUSL-1.1](compare/study/licenses/Sealpixel-BUSL-1.1.txt) | 源码可用，生产使用受限。附加授权不涵盖对外提供以打码为主、包含其代码或衍生代码的产品或服务。 |
| Omasnap | [MIT](compare/study/licenses/Omasnap-MIT.txt) | 须保留 Omasnap 自身的版权与许可声明。 |

详见[第三方许可声明](THIRD_PARTY_NOTICES.zh-hans.md)，其中列出固定的源码版本、适用条款及上游链接。
