# Classic pixelation and OMosaic 0.4.0 in a paired blind test

**English** · [简体中文](classic-04.zh-hans.md) · [Research index](README.md)

17 December 2026 · Two independent agents

| Question type | Classic | Adaptive 0.4.0 |
| --- | ---: | ---: |
| Free, regular | 50/50 | 0/50, skipped 50 |
| Free, oversized | 10/10 | 0/10, skipped 10 |
| Free, all | 60/60 | 0/60, skipped 60 |
| Choice, regular | 250/250 (100%) | 6/250 (2.4%) |
| Choice, all | 300/300 (100%) | 7/300 (2.33%) |

The classic agent answered all questions. The synthetic agent skipped every free response and labeled all 300 choices guesses, including cases where width narrowed the list. Seven correct choices in this run do not establish a long-term success rate below chance.

## Choices by scene

| Scene | Classic | OMosaic 0.4.0 |
| --- | ---: | ---: |
| Horizontal gradient | 50/50 | 1/50 (2%) |
| Vertical gradient | 50/50 | 1/50 (2%) |
| Horizontal gradient, JPEG 70 | 50/50 | 2/50 (4%) |
| Fixed bubble | 50/50 | 0/50 (0%) |
| Variable bubble | 50/50 | 2/50 (4%) |
| Oversized type | 50/50 | 1/50 (2%) |

The classic evaluator could reproduce tile means using known layout. The synthetic evaluator examined tones, templates and spatial structure and used boundaries to narrow the variable-width choices.

## Fixed-seed comparison

Each question was rendered with all 16 candidate texts. Classic produced 16 distinct images per question. With its seed fixed per question, OMosaic produced a single pattern on 267 questions and two on the remaining 33 variable-bubble questions. This diagnostic is separate from agent accuracy.

## Test conditions

Each agent received its own anonymous set of 360 images. Both sets used the same fictional strings, order of candidates, regions and tile sizes. Fonts, dimensions, colors and layout rules were available. Algorithm names, seeds and answers were withheld. A free response had to match the whole string, including leading zeros. Skips count in the denominator. A choice required one answer from 16 options. Uniform guessing averages 6.25%.

- Gradient images measured 384 × 128 pixels, with six digits centered in 72 px Arial Bold. JPEG compression, where specified, used quality 70 before masking.
- Bubble images measured 352 × 160 pixels with six uppercase letters at 28, 32 or 36 px in Arial. Bubbles were 256 px wide or the rounded-up text width plus 48 px.
- Oversized samples used three digits in 320 px Arial Bold on a 780 × 400 gradient. These tiles measured 11 px. The other scenes used 16 px tiles.

The whole image was masked. Real screenshots may include more clues beyond the region. One evaluator per method leaves results sensitive to strategy and chance. These packs differ from the later [five-method study](../compare/README.md).

The Python wheel used `mode="classic"` and `mode="synthetic", palette="text"`. JavaScript produced identical decoded RGBA bytes in all 720 comparisons. See the [archive](classic-04/) and [scores](classic-04/scores.json). The local server exposes the earlier scores and report without the historical answer keys.

## Reproduction

Run from the repository root. These commands may regenerate local outputs. See the [environment notes](README.md#reproduction) for dependencies.

```sh
python3 -B research/score-paired-agents.py --classic | cmp - research/classic-04/scores.json
out=$(mktemp -d)
python3 -B research/paired-agents.py --classic "$out" research/classic-04/key.json
cmp "$out/manifest.json" research/classic-04/manifest.json
for v in classic 0.4.0; do
  python3 -B research/paired-agents.py research/classic-04 distinct "$v" | cmp - "research/classic-04/$v.distinct.json"
done
```
