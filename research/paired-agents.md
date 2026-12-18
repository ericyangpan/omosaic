# OMosaic 0.3.0 and 0.4.0 in a paired blind test

**English** · [简体中文](paired-agents.zh-hans.md) · [Research index](README.md)

17 December 2026 · Two independent agents

| Question type | 0.3.0 | 0.4.0 |
| --- | ---: | ---: |
| Free, regular | 0/50, skipped 50 | 0/50, skipped 50 |
| Free, oversized | 10/10, skipped 0 | 0/10, skipped 10 |
| Choice, regular | 94/250 (37.6%) | 12/250 (4.8%) |
| Choice, oversized | 50/50 (100%) | 2/50 (4%) |
| Choice, all | 144/300 (48%) | 14/300 (4.67%) |

## Choices by scene

Each row contains 50 choices. Counts in parentheses are correct guesses.

| Scene | 0.3.0 hits (guessed) | 0.4.0 hits (guessed) |
| --- | ---: | ---: |
| Horizontal gradient | 24 (0) | 4 (4) |
| Vertical gradient | 7 (7) | 5 (5) |
| Horizontal gradient, JPEG 70 | 23 (0) | 1 (1) |
| Fixed bubble | 3 (3) | 0 (0) |
| Variable bubble | 37 (17) | 2 (2) |
| Oversized type | 50 (0) | 2 (2) |

The 0.3.0 agent used residual contrast on gradients, width in chat and dark tiles on large digits. It labeled 130 choices guesses, including 27 hits. The 0.4.0 agent guessed on all 250 fixed-layout questions. On variable bubbles it guessed among alternatives 49 times. Its single unambiguous selection was wrong. All 14 hits were guesses.

## Pixel dependence

These counts show how often at least two distinct outputs occurred among a question’s 16 candidates under the same seed.

| Scene | 0.3.0 | 0.4.0 |
| --- | ---: | ---: |
| Horizontal gradient | 50/50 | 0/50 |
| Vertical gradient | 0/50 | 0/50 |
| Horizontal gradient, JPEG 70 | 50/50 | 0/50 |
| Fixed bubble | 0/50 | 0/50 |
| Variable bubble | 50/50 | 32/50 |
| Oversized type | 50/50 | 0/50 |

On 0.4.0 the variable bubble produced two outputs on 32 questions and one on 18. Other scenes had identical pixels across candidates within each question. Independent seeds can still change the visible pattern.

## Test conditions

Each agent received its own anonymous set of 360 images. Both sets used the same fictional strings, order of candidates, regions and tile sizes. Fonts, dimensions, colors and layout rules were available. Algorithm names, seeds and answers were withheld. A free response had to match the whole string, including leading zeros. Skips count in the denominator. A choice required one answer from 16 options. Uniform guessing averages 6.25%.

- Gradient images measured 384 × 128 pixels, with six digits centered in 72 px Arial Bold. JPEG compression, where specified, used quality 70 before masking.
- Bubble images measured 352 × 160 pixels with six uppercase letters at 28, 32 or 36 px in Arial. Bubbles were 256 px wide or the rounded-up text width plus 48 px.
- Oversized samples used three digits in 320 px Arial Bold on a 780 × 400 gradient. These tiles measured 11 px. The other scenes used 16 px tiles.

The whole image was masked. Real screenshots may include more clues beyond the region. One evaluator per method leaves results sensitive to strategy and chance. These packs differ from the later [five-method study](../compare/README.md).

Both versions shared the per-question seeds. Each agent could analyze its images locally with Python, Pillow and NumPy. See the [automated gradient and width checks](gradient-04.md).

## Data and code

[key.json](./paired-agents/key.json) · [0.3.0.json](./paired-agents/0.3.0.json) · [0.4.0.json](./paired-agents/0.4.0.json) · [scores.json](./paired-agents/scores.json) · [manifest.json](./paired-agents/manifest.json) · [paired-agents.py](./paired-agents.py) · [score-paired-agents.py](./score-paired-agents.py) · [0.3.0.distinct.json](./paired-agents/0.3.0.distinct.json) · [0.4.0.distinct.json](./paired-agents/0.4.0.distinct.json)

## Reproduction

Run from the repository root. These commands may regenerate local outputs. See the [environment notes](README.md#reproduction) for dependencies.

```sh
python3 -B research/score-paired-agents.py | cmp - research/paired-agents/scores.json
out=$(mktemp -d)
python3 -B research/paired-agents.py "$out" research/paired-agents/key.json
cmp "$out/manifest.json" research/paired-agents/manifest.json
for v in 0.3.0 0.4.0; do
  python3 -B research/paired-agents.py research/paired-agents distinct "$v" | cmp - "research/paired-agents/$v.distinct.json"
done
```
