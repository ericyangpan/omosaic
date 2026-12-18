# v1 · Matching text after source-color masking

**English** · [简体中文](batch.zh-hans.md) · [Research index](README.md)

16 December 2026 · Synthetic text · Lossless canvas · Chrome 159.0.8154.59

## Paired choices

Two independent agents received anonymous crops with the same rendering parameters, regions, grids and candidate order. Each had to pick one of 16 uniformly randomized options. The classic agent got 12/12 strings and 60/60 characters. The synthetic agent got 0/12 and 5/60, with low confidence throughout.

| ID | Font / tile px | Answer | Classic | Synthetic | Identical synthetic PNGs |
| --- | --- | --- | --- | --- | ---: |
| 01 | 24 / 8 | 155551 | 155551 | 339074 | 6 |
| 02 | 24 / 8 | 陈青知 | 陈青知 | 江之云 | 3 |
| 03 | 24 / 8 | 云LP岚68 | 云LP岚68 | 轩BQ雪02 | 3 |
| 04 | 24 / 30 | 743781 | 743781 | 031281 | 13 |
| 05 | 24 / 30 | 杨云晨 | 杨云晨 | 秦之岚 | 9 |
| 06 | 24 / 30 | 晓FB安61 | 晓FB安61 | 澄ER宇49 | 11 |
| 07 | 40 / 16 | 576917 | 576917 | 913932 | 15 |
| 08 | 40 / 16 | 陈之澄 | 陈之澄 | 赵夏川 | 10 |
| 09 | 40 / 16 | 轩KA之04 | 轩KA之04 | 澄CC知95 | 15 |
| 10 | 64 / 48 | 930947 | 930947 | 887984 | 13 |
| 11 | 64 / 48 | 陆然夏 | 陆然夏 | 陆白知 | 13 |
| 12 | 64 / 48 | 晨JM安40 | 晨JM安40 | 云PN晓13 | 15 |

Each classic PNG identified just one candidate. Between 3 and 15 candidates produced byte-identical synthetic PNGs per question. Picking randomly among exact matches would average 1.57 hits here, versus 0.75 ignoring the image. The observed zero leaves open the possibility of narrowing a list.

## Classification without a candidate list

Each category supplied 1,024 distinct training strings and 256 held-out strings. Six-digit numbers included leading zeros. Three-character Chinese names had 16 possibilities per position. Mixed strings used one Chinese character, two capital letters, another Chinese character and two digits. Fonts and backgrounds also varied by category.

The classifier compared each image’s full RGB tile vector with the average vector for each character at each position, choosing the nearest by Euclidean distance. The same 768 test strings were rendered at three font sizes and four tile sizes, yielding 9,216 instances and 46,080 character positions.

| Text | Classic exact | Synthetic exact | Classic characters | Synthetic characters | Random characters |
| --- | ---: | ---: | ---: | ---: | ---: |
| Digits | 722 / 3,072 | 0 / 3,072 | 59.71% | 12.58% | 10.00% |
| Chinese names | 1,529 / 3,072 | 0 / 3,072 | 68.78% | 10.99% | 6.25% |
| Mixed | 563 / 3,072 | 0 / 3,072 | 55.26% | 9.42% | 7.50% |
| Total | 2,814 / 9,216 | 0 / 9,216 | 59.74% | 11.00% | 8.25% |

### Classic exact matches out of 256 by tile size

| Text | Font px | 8 px | 16 px | 30 px | 48 px |
| --- | ---: | ---: | ---: | ---: | ---: |
| Digits | 24 | 72 | 4 | 0 | 0 |
| Digits | 40 | 214 | 37 | 4 | 0 |
| Digits | 64 | 232 | 150 | 4 | 5 |
| Chinese names | 24 | 225 | 49 | 3 | 1 |
| Chinese names | 40 | 252 | 197 | 67 | 6 |
| Chinese names | 64 | 256 | 249 | 159 | 65 |
| Mixed | 24 | 48 | 0 | 0 | 0 |
| Mixed | 40 | 149 | 12 | 0 | 0 |
| Mixed | 64 | 223 | 126 | 5 | 0 |

The synthetic classifier scored zero exact matches in all 36 groups. Moving text two pixels right and one down reduced classic string accuracy from 30.53% to 19.62% and character accuracy from 59.74% to 48.21%. Synthetic accuracy remained 0% and 11.00%.

A separate test with spaced 88 px Menlo digits, 30 px tiles and a 640 × 116 crop yielded 96/256 classic and 0/256 synthetic hits. Classic gave 256 distinct outputs and v1 gave one.

## Known candidates

For 256 equally likely candidates with known conditions and K distinct outputs, optimal exact accuracy is K/256. Only a singleton output identifies the source uniquely.

| Metric | Classic | Synthetic |
| --- | ---: | ---: |
| Unique matches | 9,116 / 9,216 | 56 / 9,216 |
| Optimal exact accuracy | 99.40% | 2.58% |
| Random baseline | 0.39% | 0.39% |

With 24 px text and 8 px tiles, 256 Chinese names produced 17 synthetic images. Colors can still exclude candidates. See the [independent-palette study](text-redaction.md).

## Data and code

[agent-questions.json](./agent-questions.json) · [agent-scores.json](./agent-scores.json) · [batch-results.json](./batch-results.json) · [baseline-v1.js](./baseline-v1.js)

## Reproduction

Run from the repository root. These commands may regenerate local outputs. See the [environment notes](README.md#reproduction) for dependencies.

```sh
node research/verify.cjs
node research/batch.cjs
```
