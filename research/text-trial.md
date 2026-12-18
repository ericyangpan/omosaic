# Adaptive backgrounds in 0.2.0 and the v5 whole-region palette

**English** · [简体中文](text-trial.zh-hans.md) · [Research index](README.md)

Two independent agents each selected one of 16 candidates using anonymous PNGs and the disclosed layout, color, font, tile and compression parameters. The experiment did not establish an overall change in accuracy. Bubble width did reveal information.

| Sample | Whole region | Adaptive |
| --- | ---: | ---: |
| Original single background | 2/40 | 4/40 |
| New fixed width | 13/120 | 6/120 |
| New variable width | 1/40 | 7/40 |
| New subtotal | 14/160 (8.75%) | 13/160 (8.13%) |
| All | 16/200 (8.0%) | 17/200 (8.5%) |

Only v5 was correct on 15 questions and only Adaptive on 16. The two-sided exact McNemar p-value was 1.00. This does not establish equivalence. Among the 81 cases with actual partitioning, v5 had 5 correct and Adaptive 8. The Adaptive evaluator guessed without evidence on 190 questions and got 12 right. On the ten questions narrowed by width, it got five right.

## Which inputs changed?

The first 40 targets matched byte for byte between methods. All candidates for each of those questions mapped to the same pixels. The earlier v5 result of 1/40 came from a separate evaluation. In the 160 new questions, 40/40 lossless and 40/40 JPEG 0.85 inputs changed under partitioning, compared with 1/40 at 0.55 and 0/40 at 0.35. The other 79 fell back to whole-region sampling.

| Scene | Questions | Whole narrows | Adaptive narrows | Whole unique | Adaptive unique |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixed green name | 40 | 3 | 3 | 0 | 0 |
| Digits across bubbles | 40 | 3 | 2 | 0 | 0 |
| Fixed random colors | 40 | 1 | 1 | 0 | 0 |
| Variable letters | 40 | 0 | 10 | 0 | 3 |
| New total | 160 | 7 | 16 | 0 | 3 |

## Question 162

| Whole region | Adaptive |
| --- | --- |
| ![Whole](text-162-auto.png) | ![Adaptive](text-162-split.png) |

The green bubble occupied the last 184 px. Only candidate 12, YVQNXH in 32 px Arial, matched that width after rounding up and adding 48 px of padding. Reading the strokes was unnecessary.

## Independent width check

| Condition | Whole region | Adaptive |
| --- | ---: | ---: |
| Fixed width hits | 24/256 | 24/256 |
| Variable width hits | 24/256 | 187/256 |
| Variable width unique | 0/256 | 115/256 |

Each of 256 fresh groups contained 16 unique six-letter strings. The lossless tests used Arial at 28, 32 or 36 px. Fixed bubbles were 256 px wide. The three 24/256 scores were first-option defaults. Adaptive recovered all variable widths, yielding 115 singletons and 72 correct tie breaks. Uniform guessing within width groups gives 68.81% expected accuracy here, versus 6.25% without width. Use fixed bounds covering the field and bubble edges for sensitive content.

## Data and code

[agent-v5-questions.json](./agent-v5-questions.json) · [text-questions.json](./text-questions.json) · [text-auto-answers.json](./text-auto-answers.json) · [text-split-answers.json](./text-split-answers.json) · [text-observations.json](./text-observations.json) · [text-scores.json](./text-scores.json) · [text-width.json](./text-width.json)

## Reproduction

Run from the repository root. These commands may regenerate local outputs. See the [environment notes](README.md#reproduction) for dependencies.

```sh
node research/text-score.cjs
out=$(mktemp -d)
node research/text-trial.cjs "$out" research/text-questions.json
cmp "$out/observations.json" research/text-observations.json
node research/text-score.cjs "$out"
node research/text-width.cjs
```
