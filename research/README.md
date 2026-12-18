# Research archive

**English** · [简体中文](README.zh-hans.md)

The [five-method comparison](../compare/README.md) uses the same 360 fictional questions for each method. Earlier studies use different samples, tasks and evaluators. Compare rates within the same study. The labels v1 through v5 refer to prototypes and 0.x to library releases.

## Reports

- [Classic pixelation and OMosaic 0.4.0 in a paired blind test](classic-04.md)
- [OMosaic 0.3.0 and 0.4.0 in a paired blind test](paired-agents.md)
- [Gradient and boundary tests for OMosaic 0.4.0](gradient-04.md)
- [Adaptive backgrounds in 0.2.0 and the v5 whole-region palette](text-trial.md)
- [v1 · Matching text after source-color masking](batch.md)
- [v2 · Selecting existing colors](v2.md)
- [v3 · Texture and palette leakage](v3.md)
- [v4 · Independent random patterns](v4.md)
- [v5 · JPEG color leakage and blind tests](v5.md)
- [Screenshot text redaction · What can pixels reveal?](text-redaction.md)
- [Related approaches to synthetic screenshot masking](related-work.md)

## Reproduction

See [archive verification](../compare/README.md#verification). Checking recorded scores requires no new agent calls. Some historical scripts overwrite local outputs. The experiments used different subsets of macOS, Chrome, Playwright, Menlo, PingFang SC, Arial, Python 3, NumPy 2.0.2, Pillow 11.3.0 and version-specific local wheels. Fonts, rendering libraries and randomized patterns can change rerun results.

[Back to the project](../README.md)
