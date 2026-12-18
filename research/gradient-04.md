# Gradient and boundary tests for OMosaic 0.4.0

**English** · [简体中文](gradient-04.zh-hans.md) · [Research index](README.md)

17 December 2026 · macOS · Automated 1 of 16 classification

## Gradients

| Dataset and background | Gradient | 0.3.0 | 0.4.0 | 0.4.0 rate |
| --- | --- | ---: | ---: | ---: |
| Repeat | Horizontal lossless | 89/256 | 19/256 | 7.42% |
| Repeat | Vertical lossless | 20/256 | 19/256 | 7.42% |
| Independent | Horizontal lossless | 80/256 | 18/256 | 7.03% |
| Independent | Vertical lossless | 14/256 | 14/256 | 5.47% |
| Independent | Horizontal JPEG 70 | 76/256 | 18/256 | 7.03% |

Each dataset had 16 groups of 16 distinct six-digit numbers. Every candidate served as the target once. The repeat set reused previous numbers and textures. The independent set used another sequence. Backgrounds share numbers within datasets, so rows are correlated.

Text was centered 72 px Arial Bold on a 384 × 128 image, fully masked at 16 px using the text palette. Gradient endpoints matched across orientations. JPEG was applied before masking. The reference for each candidate averaged tile RGB values from eight independent patterns. A ninth pattern was the test. An isolated scorer received only the references and shuffled tile RGB values and picked the nearest by Euclidean distance. Both versions shared inputs and seeds.

For 0.4.0 all 16 candidates within every group gave identical tile colors at a fixed seed. For 0.3.0 the distinct-output counts summed across groups reached 233 on independent horizontal lossless inputs and 245 on JPEG inputs. This result is specific to these templates and this classifier.

## Bubble width

| Width method | First choice | Unique and correct |
| --- | ---: | ---: |
| Previous exact estimate | 187/256 | 115/256 |
| 0.4.0 exact estimate | 21/256 | 3/256 |
| 0.4.0 grouped at 32 px | 30/256 | 3/256 |

The 256 earlier width questions used six uppercase letters in a green bubble with known padding. The observer measured the continuous green section of the bottom row. Grouping rounded observed and predicted edges to 32 px. Ties favored the first match and empty results the first option. The fixed-width control gave 24/256 hits from the fallback alone. Coarse widths still provide clues.

![A selection spanning two chat bubbles](panels-04.png)

[Boarding pass](ticket-04.png) · [Large digits](large-04.png)

Equal edges and seeds produce equal results for the same detected gradient model. Text or JPEG noise reaching the edge can break that condition. For sensitive fields allow clean margins and use predetermined colors and bounds.

## Data and code

[text-width.json](./text-width.json) · [gradient-trial.py](./gradient-trial.py) · [gradient-scores.json](./gradient-scores.json) · [text-width.cjs](./text-width.cjs) · [text-width-04.json](./text-width-04.json)

## Reproduction

Run from the repository root. These commands may regenerate local outputs. See the [environment notes](README.md#reproduction) for dependencies.

```sh
python3 -B research/gradient-trial.py
node research/text-width.cjs
```
