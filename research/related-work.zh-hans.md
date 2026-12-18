# 截图文字的合成马赛克方案对照

[English](related-work.md) · **简体中文** · [研究目录](README.zh-hans.md)

2026-12-17 · 对照版本 OMosaic 0.4.0 · [本项目盲测](./classic-04.zh-hans.md)

**Screenwide 的目标最接近，Sealpixel 的插件最值得作为外部库对照。** 前者同时考虑原色、文字位置和候选匹配风险，后者提供一种更容易验证的策略，直接从遮罩外取色。两条路线在跨聊天气泡和整幅截图上有不同的取舍。

本文比较的是公开代码、测试断言及产品说明。第三方结果未经本地复跑，不能与 OMosaic 的 Agent 命中率直接排名。源码链接尽量固定到具体提交，仓库中的实现不一定已进入公开发行版。

## 一、四个直接可比的设计

| 项目与形态 | 取色与生成方式 | 具体取舍 |
| --- | --- | --- |
| [Screenwide](https://github.com/overpolish/screenwide)，截图与录屏工具 | 从框外估计底色，把选区沿水平方向分成粗区。每区最多保留两种区别于底色的颜色，按种子与色块坐标合成深浅。 | 可大致保留一行文字不同部分的颜色，也会透露哪些粗区有字或是空白。纵向跨行时局部色彩会合并。 |
| [@sealpixel/plugin-redact](https://www.npmjs.com/package/@sealpixel/plugin-redact)，编辑器插件 | 默认 mosaic 模式用包围框外四条色带的均色插值，再用网格位置改变亮度。排除同一阶段中其他遮罩覆盖的像素。 | 给定相同外部像素、几何与参数，改变内部文字应得到相同输出。没有可用的外部颜色时，以中灰为基色。 |
| [Omasnap](https://github.com/omacom/omasnap)，截图编辑器 | 在整框均匀抽样，用 64 个 RGB 色桶归类，按出现频次选最多六个桶的均色，再随机分配给独立色块。 | 位置与原笔画脱钩，但入选颜色及桶内均值仍可能受文字影响。跨白色与绿色气泡的大框共用一个调色板。 |
| [OpenCircle](https://github.com/AmerAlreyahi/OpenCircle)，截图标注工具 | Pixelate 估计底色与文字色，将文字色粗量化后以固定比例混入，再根据种子生成粗细两层纹理。Soft 则从框外估计背景。 | 两种模式的隐私条件不同。Pixelate 仍使用选区内的颜色统计，Soft 更适合参考如何处理框外采样与干扰笔画。 |

### Screenwide 的测试与 OMosaic 有什么区别

[原生渲染路径](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/annotations/src/redact/native.rs#L106-L140)用框外像素估计底色。[分区逻辑](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/annotations/src/redact/palette.rs#L58-L99)以选区高度和两个色块宽度为下限计算粗区边长。各区[筛选颜色](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/annotations/src/redact/palette.rs#L166-L186)时使用 2% 的最低占比，最后由[着色器](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/compositor/src/shaders/redact.wgsl#L126-L151)决定每格使用哪种色彩及混合比例。

[测试代码](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/export/src/render_tests/redact_attack_tests.rs#L51-L84)选用四个四位数作为真值，配置三种字形条件和三种格宽。每题对照一万个候选。[传统对照](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/export/src/render_tests/redact_attack_tests.rs#L193-L208)要求符合色块笔画计数的候选不超过十个。[合成模式断言](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/export/src/render_tests/redact_attack_tests.rs#L277-L334)要求按该判别规则，至少和真值一样可能的候选仍有一万个。这里有一万个**候选**，真值只有四个。该指标与十六选一的首选命中率不同。

### Sealpixel 的测试覆盖了什么

[官方说明](https://docs.sealpixel.dev/guide/assisted-redaction)及[取色代码](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs#L216-L286)显示亮度偏移由坐标决定。重复导出时，网格及周围取色不变就会得到相同图案。[区域处理顺序](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs#L35-L78)也很关键，先标记各区并处理 mosaic，再处理其他可能跨界取样的效果。

[单区测试](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs#L706-L735)替换遮罩内的像素并比较完整结果。[整图和多区测试](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs#L831-L923)检查无外部颜色时的回退以及不同处理顺序。对于框外仍含文字残笔、JPEG 痕迹或重复信息的图片，测试结论不涵盖这些线索。

[包清单](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/packages/plugins/redact/package.json)将许可标为 BUSL-1.1。[项目说明](https://github.com/9feet/sealpixel#licence)将其归类为源码可用软件。

### Omasnap 与 OpenCircle 的取色

[Omasnap 的取色和填充](https://github.com/omacom/omasnap/blob/b894dc8f794310247bad223a2f3f36aabf18a65a/src/capture.cpp#L946-L1049)将采样位置丢弃，调色板内的颜色按伪随机索引分配。常见颜色更容易入选，但入选后不会直接按原像素的占比重绘。

[OpenCircle 的取色](https://github.com/AmerAlreyahi/OpenCircle/blob/ee15d8d4ca759f449a951adfb34084d89c1e2e0d/src/features/snip/annotate/blur.rs#L1219-L1248)以最常见的精确颜色为底色，从亮度差最大的 2% 像素中估计前景色。[色彩量化](https://github.com/AmerAlreyahi/OpenCircle/blob/ee15d8d4ca759f449a951adfb34084d89c1e2e0d/src/features/snip/annotate/blur.rs#L415-L465)和[纹理生成](https://github.com/AmerAlreyahi/OpenCircle/blob/ee15d8d4ca759f449a951adfb34084d89c1e2e0d/src/features/snip/annotate/blur.rs#L1169-L1216)彼此分开。它的[候选匹配测试](https://github.com/AmerAlreyahi/OpenCircle/blob/ee15d8d4ca759f449a951adfb34084d89c1e2e0d/src/features/snip/annotate/tests.rs#L655-L732)调用的辅助函数[选择 Frost 样式](https://github.com/AmerAlreyahi/OpenCircle/blob/ee15d8d4ca759f449a951adfb34084d89c1e2e0d/src/features/snip/annotate/tests.rs#L253-L259)，不能直接当成 Pixelate 的实测成绩。

## 二、类似库和容易混淆的实现

| 项目 | 与本项目的关系 |
| --- | --- |
| [Fastgrab · Python](https://github.com/mherkazandjian/fastgrab/blob/fb5a1d16cf5388bfd833fb3de3a0f5c66450007e/fastgrab/effects.py#L639-L712) | pixelate-random 每格随机取色，放弃原色。pixelate-random-shuffle 保留各格均色并打乱顺序，整体色彩分布仍在。两种机制可以作为对照。 |
| [@anonymiser/core · TypeScript](https://github.com/Yasirdora/anonymiser/blob/bc7bebf330d8af226fef607eb9a99e0c45d7120e/README.md#L42-L43) | README 使用 synthetic-mosaic 名称，但[对应代码](https://github.com/Yasirdora/anonymiser/blob/bc7bebf330d8af226fef607eb9a99e0c45d7120e/src/redact/apply.ts#L282-L344)仍按格计算原始 RGBA 均值，再给 RGB 叠加偏移。不能从名称推断输出独立于原文字。 |
| [Greenshot · C#](https://github.com/greenshot/greenshot/blob/c51715c05ec7c0496ef89347b86664a077272f25/src/Greenshot.Editor/Drawing/Filters/PixelizationFilter.cs#L118-L244) | 随机改变网格边界，给块均色和单像素加噪，纯色区域尽量不加噪。笔画位置仍参与局部均值。 |
| [Voidshot · TypeScript](https://github.com/relaxcorp/voidshot/blob/3714079f25a4b95a4747dcda65b61e92edbbfdbf/src/redact.ts#L141-L158) | 从随机种子生成带少量色偏的灰调色块，可模拟马赛克外观，缺少对原气泡颜色的适配。 |
| [Glossyshots · TypeScript](https://github.com/abg5f/Glossyshots/blob/2353fb4cab4126726549ccd2d64e01b8e2045c96/src/editor/redact.ts#L108-L183) | 用框外四边重建平滑背景，叠加随机生成的虚拟文字行和噪点。视觉目标更接近模糊。 |
| [Reduct Secure Blur](https://reduct.video/blog/secure-blur/) | 2023 年的产品说明已提出仅用区域外像素构造近似模糊的遮盖效果，并说明外部内容及选区形状仍然可见。 |

研究方面，[Hill 等，2016](https://hovav.net/ucsd/papers/hzss16.html)专门评估文字打码与模糊后的恢复风险。[Fan，2018](https://par.nsf.gov/servlets/purl/10081774#page=6)研究给像素化结果添加按隐私参数校准的拉普拉斯噪声，另有[第三方 Python 实现](https://github.com/kkodoo/dp-pix)。这条路线有明确的数学假设。普通随机纹理和单次盲测成绩都不能直接解释成差分隐私保证。

## 三、OMosaic 0.4.0 的实际定位

[区分底色模式](../packages/javascript/omosaic.js#L257-L366)会估计选区内最外一圈像素的渐变。平坦色块采用横纵分区，内部分界横坐标按 32 像素、纵坐标按 8 像素取整，对边界附近的合成颜色做混合。无法分区时可回退为整框取色。因此，把“完全不依赖选区像素”写成该模式的承诺会超出实现范围。

[本地对照数据](./classic-04.zh-hans.md)中，固定同一题的图案、替换 16 个候选时，300 题中有 267 题保持完全一致，另外 33 题出现两种输出，全部集中在会随字宽伸缩的气泡。该现象说明粗略布局仍可能帮助筛选候选。

对库使用者最有意义的区别是，OMosaic 把聊天气泡、渐变背景、背景交界扩散和可换图案做成可在 JavaScript 与 Python 中复验的文字打码接口。现有公开证据不足以主张合成马赛克首创，也不足以宣称相对上述工具具备更低的通用破解率。

## 四、适合继续验证的条件

- 保持框外像素不变，分别替换框内正文、四边和整框，区分仅依赖外侧、依赖框内边缘、依赖整框色板三种行为。
- 同一张聊天图分别用固定宽度和随文字变化的气泡。把字形泄漏与仅凭布局可以筛掉的候选数分开统计。
- 对相邻和交叠选区交换绘制顺序，检查改变一个字段后另一个区域的输出是否改变。
- 同时测试带上下文的小选区和整图遮盖。外部取色方案遇到整图遮盖时缺少样本，仅测整图无法评价背景适配。
