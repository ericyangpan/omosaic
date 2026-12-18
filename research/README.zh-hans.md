# 研究目录

[English](README.md) · **简体中文**

[五种算法的对照实验](../compare/README.zh-hans.md)使用同一套 360 道虚构题目。早期实验的样本、任务和评测方法各有不同，不能跨报告直接比较命中率。v1 至 v5 表示算法原型，0.x 表示库版本。

## 报告

- [传统马赛克与 OMosaic 0.4.0 独立 Agent 盲测](classic-04.zh-hans.md)
- [OMosaic 0.3.0 与 0.4.0 独立 Agent 盲测](paired-agents.zh-hans.md)
- [OMosaic 0.4.0 · 渐变与背景边界盲测](gradient-04.zh-hans.md)
- [OMosaic 0.2.0 · 区分底色与 v5 整框取色的文字盲测](text-trial.zh-hans.md)
- [OMosaic 保留选区原色的批量盲测 v1](batch.zh-hans.md)
- [OMosaic 原色合成 v2 对照](v2.zh-hans.md)
- [OMosaic 原色合成 v3](v3.zh-hans.md)
- [OMosaic v4 视觉对照与盲测](v4.zh-hans.md)
- [OMosaic v5 · JPEG 色差与文字盲测](v5.zh-hans.md)
- [截图文字打码的泄漏风险与合成马赛克设计](text-redaction.zh-hans.md)
- [截图文字的合成马赛克方案对照](related-work.zh-hans.md)

## 复验

先阅读[归档验证说明](../compare/README.zh-hans.md)。只核对已有结果时无需重新调用 Agent。历史脚本可能更新本地数据。部分实验使用 macOS、Chrome、Playwright、Menlo、PingFang SC、Arial、Python 3、NumPy 2.0.2、Pillow 11.3.0 和对应版本的本地 wheel。字体、渲染环境与随机图案都会影响复跑结果。

[返回项目首页](../README.zh-hans.md)
