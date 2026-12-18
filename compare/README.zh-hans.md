# 五种文字马赛克对照实验

[English](README.md) · **简体中文**

2026-12-17 · [视觉对照](https://omosaic.yangpan.com/#summary) · [跨气泡样例](https://omosaic.yangpan.com/#gallery-span) · [盲测成绩](https://omosaic.yangpan.com/#scores) · [分场景数据](study/results/scores.json)

## 五位独立 Agent 的盲测成绩

每组答同一套 360 题。开放题要求完整还原，保留前导零，弃答计入分母。十六选一必须作答，随机基准为 6.25%。猜测列只统计选择题，包含筛掉部分选项后再猜的情况。

| 算法 | 无候选还原 | 弃答 | 十六选一命中 | 标记猜测 | 其中猜中 | 16 个候选输出完全相同的题数 |
|---|---:|---:|---:|---:|---:|---:|
| 传统 | 60/60 | 0 | 300/300（100%） | 0 | 0 | 0/300 |
| Screenwide | 0/60 | 60 | 114/300（38%） | 236 | 54 | 8/300 |
| Sealpixel | 0/60 | 60 | 16/300（5.33%） | 300 | 16 | 300/300 |
| Omasnap | 4/60 | 50 | 295/300（98.33%） | 10 | 5 | 0/300 |
| OMosaic 0.4.0 | 0/60 | 60 | 26/300（8.67%） | 298 | 24 | 267/300 |

最后一列比较同一道选择题内，固定参考图案时 16 张打码图在选区内的完整 RGB 字节。不同题目之间使用不同的种子。该列反映输出对原文的依赖，不能直接换算为命中率。

### 十六选一各场景命中数，每格满分 50

| 场景 | 传统 | Screenwide | Sealpixel | Omasnap | OMosaic |
|---|---:|---:|---:|---:|---:|
| 横向渐变 | 50 | 8 | 1 | 49 | 1 |
| 纵向渐变 | 50 | 19 | 3 | 47 | 6 |
| 横向渐变 JPEG 70 | 50 | 47 | 3 | 49 | 3 |
| 定宽气泡 | 50 | 8 | 4 | 50 | 5 |
| 变宽气泡 | 50 | 9 | 1 | 50 | 8 |
| 超大字 | 50 | 23 | 4 | 50 | 3 |

不计超大字时，传统马赛克、Screenwide、Sealpixel、Omasnap、OMosaic 的选择题命中数依次为 250、91、12、245、23，分母为 250。开放题仅传统组答对 50/50。其余各组在常规字号下全部弃答。

## 视觉与可识别线索

- **传统马赛克**保留色块与笔画的空间对应。已知字体和排版时，Agent 通过重绘和逐块均色比对还原了全部文字。
- **Screenwide** 的色块在横向粗分区内变化。跨气泡时，同一列的深色和绿色会扩散至不同高度。Agent 比较各分区深色覆盖与颜色分布。JPEG 组命中 47/50，未压缩横向渐变组为 8/50。两组原文与候选不同，不能将全部差异归因于压缩。
- **Sealpixel** 在白底上很浅，在跨气泡大框中会把几种底色揉成一片。相同场景的外部像素固定，16 个候选的图像完全相同，全部命中来自随机选择。
- **Omasnap** 的色块对比强，位置随机，调色板仍能区分大部分候选。Agent 仅凭颜色集合就唯一匹配 290 题，均正确。开放题仅在超大三位数场景尝试作答，利用选择题的已知候选色板建模，在 1,000 个组合中推测，10 次猜测命中 4 次。
- **OMosaic** 在跨气泡样例中保留绿、白气泡和灰色间隙。33 道变宽题在固定参考种子下产生两种图像，气泡的粗略宽度可缩小候选集。[第 083 题](https://omosaic.yangpan.com/#case-083)和[第 316 题](https://omosaic.yangpan.com/#case-316)各只剩一个候选，均答对。其余 298 次均标记为猜测。

如果只利用 OMosaic 的上述宽度分组，且能准确识别目标所属组，正确答案在 16 个选项中均匀抽取，则一道题在组内均匀猜测的期望命中率为组数除以 16。本套试题中相应期望为 (267 + 33 × 2) / (300 × 16) ≈ 6.94%。这是给定分组的条件估算。实测的 8.67% 会随随机选择变化。

## 适用范围

每个独立上下文只分配一个匿名包，均在同一台机器上运行，依赖访问约定隔离。各组有相同的题图规范、原文重绘代码和候选采样，可自行编程，无算法标签、真值或种子。每组只有一位 Agent，策略和猜测口径可能不同。开放题无直接候选，同组其他题的公开参考信息可用于建模。单次结果不足以给接近随机水平的算法排序，零次还原也不构成隐私保证。

样本由项目已有的 [Pillow 生成器](../research/paired-agents.py)重新随机抽取，六类各含 10 道开放题及 50 道选择题。气泡为六位大写字母，目标在右下方。超大字为 320 px 的三位数字，其他渐变题为 72 px 的六位数字。常规色块为 16 px，超大字为 11 px。打码前 JPEG 质量 70，输出统一为 PNG。各场景四周加入 32 px 的相同背景，避免整图选区导致框外采样失效。

每题每组共用同一原图、几何和色块大小。各随机算法按支持的位数使用相同的种子输入。每道选择题的候选共享一个独立于目标的参考种子，提供选区 RGB 数组每隔一个色块宽度的采样。目标图含完整像素。由于增加了候选渲染信息、框外背景并重新抽题，本轮成绩不能与历史盲测直接比较。

## 渲染版本

[第三方许可声明](../THIRD_PARTY_NOTICES.zh-hans.md)列出 Screenwide（GPL-3.0-or-later）、Sealpixel（BUSL-1.1）和 Omasnap（MIT）的版本与条款。三个组件分别编译至带有许可全文的独立目录。[Screenwide 的 CPU 适配文件](study/host.rs)按 GPL-3.0-or-later 发布。Sealpixel 仅用于非生产环境评测，生产使用受额外限制。实验归档保留原版 0.4.0 wheel 以匹配清单摘要。日常使用请下载[带 MIT 声明的 0.4.0 包](../packages/python/dist/omosaic-0.4.0-py3-none-any.whl)。

统一采用不透明图片与直角矩形。三个外部算法均为固定版本的核心代码适配，未执行完整应用。源码只在独立构建目录读取，保留各自的许可条件。

- [传统与 OMosaic](../research/wheels/omosaic-0.4.0-py3-none-any.whl) 使用 0.4.0 的 classic 和 synthetic 模式，后者设置 `palette="text"`。
- Screenwide 使用 [Rust 框外颜色](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/imaging/src/surface_colour.rs)与[分区调色板](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/annotations/src/redact/palette.rs)，[着色器](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/compositor/src/shaders/redact.wgsl#L126-L151)在 CPU 上求值。浮点舍入与 GPU 可能略有区别，尤其会影响基于颜色的判断。
- Sealpixel 使用 [mosaic 的 Rust 实现](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs#L216-L376)，使用整图网格，排除其他选区，整数网格下以标准库计算取整。
- Omasnap 使用 [C++ 原始取样、随机数及绘制循环](https://github.com/omacom/omasnap/blob/b894dc8f794310247bad223a2f3f36aabf18a65a/src/capture.cpp#L946-L1049)，用不透明像素缓冲区封装 Qt 读写，并按目标格宽除以 12 设定缩放。

## 本地复核

从项目根目录启动 OMosaic 首页。展示的样例支持三种尺寸和三组预生成图案。

```sh
python3 -B server.py
```

[归档](study/results/)包括真值、目标与候选摘要、五份原始答卷和汇总成绩。以下检查重算得分，校验 1,800 张目标图与 45 组演示图。原测环境为 macOS、Python 3、NumPy、Pillow 11.3.0 和系统 Arial 字体。PNG 编码器版本变化可能导致摘要不同。

```sh
cd compare/study
python3 -B verify.py
```

重建匿名包需要 Rust、支持 C++20 的 clang++，并需获取由 SHA-256 固定的上游文件。静态图库和复核分数无需联网。以下命令重新生成同一组图片和参考数组，并与已存摘要比较。

```sh
out=$(mktemp -d)
python3 -B build.py "$out"
python3 -B trial.py "$out"
```
