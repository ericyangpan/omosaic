# Five ways to mask screenshot text

**English** · [简体中文](README.zh-hans.md) · [Scores by scene](study/results/scores.json) · [Answer sheets](study/results/)

With the [local demo](../README.md#quick-start) running, see the [gallery](http://127.0.0.1:8731/#gallery-span), [results](http://127.0.0.1:8731/#benchmark) and [individual questions](http://127.0.0.1:8731/#inspect).

## Results

Each of five agents evaluated one method on the same 360 fictional images. Free responses required an exact string, including leading zeros. Skipped questions count in the denominator. The agent had to choose one of 16 options on each remaining question. Uniform guessing averages 6.25%. Guesses include choices after ruling out some options.

| Method | Exact | Skipped | Correct choices | Guesses | Correct guesses | Identical for all 16 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Classic | 60/60 | 0 | 300/300 (100%) | 0 | 0 | 0/300 |
| Screenwide | 0/60 | 60 | 114/300 (38%) | 236 | 54 | 8/300 |
| Sealpixel | 0/60 | 60 | 16/300 (5.33%) | 300 | 16 | 300/300 |
| Omasnap | 4/60 | 50 | 295/300 (98.33%) | 10 | 5 | 0/300 |
| OMosaic 0.4.0 | 0/60 | 60 | 26/300 (8.67%) | 298 | 24 | 267/300 |

The last column counts questions where all 16 replacements produced identical masked RGB bytes for the same reference seed. Seeds vary by question. This measures dependence on the source under controlled replacements.

### Correct choices out of 50 per scene

| Scene | Classic | Screenwide | Sealpixel | Omasnap | OMosaic |
| --- | ---: | ---: | ---: | ---: | ---: |
| Horizontal gradient | 50 | 8 | 1 | 49 | 1 |
| Vertical gradient | 50 | 19 | 3 | 47 | 6 |
| Horizontal gradient, JPEG 70 | 50 | 47 | 3 | 49 | 3 |
| Fixed bubble | 50 | 8 | 4 | 50 | 5 |
| Variable bubble | 50 | 9 | 1 | 50 | 8 |
| Oversized type | 50 | 23 | 4 | 50 | 3 |

Excluding oversized type gives 250, 91, 12, 245 and 23 correct choices out of 250 respectively. Only the classic agent answered the 50 regular-size free responses, getting all 50 right.

## Which clues survived?

- **Classic** preserved the spatial distribution of strokes. Reproducing the known layout and comparing tile means recovered every string.
- **Screenwide** varied colors in coarse horizontal zones. Dark and green tiles can spread vertically across bubbles. The agent compared darkness and color distributions. Its 47/50 JPEG result and 8/50 lossless horizontal result used different candidates and targets, so the gap cannot be attributed solely to compression.
- **Sealpixel** was pale on white and blended the gap between chat bubbles into a single field. Exterior pixels were fixed within a scene. All candidate images matched and every hit was a guess.
- **Omasnap** randomized high-contrast tiles. Palette colors alone uniquely identified 290 answers correctly. On the oversized three-digit free responses the agent used reference palettes from other questions to model 1,000 strings. Four of ten guesses were correct.
- **OMosaic** preserved the green and white bubbles and gray gap. For 33 variable-width questions the candidates split into two patterns. Width identified a single candidate on [083](http://127.0.0.1:8731/#case-083) and [316](http://127.0.0.1:8731/#case-316). Both were correct. The agent labeled its other 298 responses guesses.

If an observer identifies the width group perfectly, the true option is uniform and the observer guesses uniformly within that group, expected accuracy is the number of groups divided by 16. Across this set that gives (267 + 33 × 2) / (300 × 16) ≈ 6.94%. The observed 8.67% includes sampling variation.

## Protocol and scope

Each agent had an anonymous pack, layout code, specifications and the option to write programs. Separate contexts ran on the same machine under agreed access restrictions. Method labels, answers and target seeds were withheld. Each method has one evaluator. Strategies and confidence labels can differ. Reference data elsewhere in the pack could inform free responses. These results cannot reliably rank methods close to chance or guarantee privacy.

The [Pillow generator](../research/paired-agents.py) drew a fresh set. Each scene has 10 free responses and 50 choices. Bubbles contain six uppercase letters at lower right. Oversized text uses three digits at 320 px and 11 px tiles. Gradients use six digits at 72 px. Regular tiles are 16 px. JPEG quality 70 applies before masking. All outputs are PNGs with 32 px of matching exterior context for methods that sample outside.

All methods share source images, geometry, tile sizes and seed inputs within their respective bit widths. Each set of 16 choices shares a reference seed independent of its target. Agents received RGB samples at tile-width intervals for references and full target images. The exterior context, candidate information and new draw differ from earlier experiments.

## Implementations

The [third-party notices](../THIRD_PARTY_NOTICES.md) identify Screenwide (GPL-3.0-or-later), Sealpixel (BUSL-1.1) and Omasnap (MIT). Each builds in its own directory with its license. The [Screenwide CPU adaptation](study/host.rs) is GPL-3.0-or-later. Sealpixel is used for non-production evaluation and restricts production use. The study uses the original 0.4.0 wheel to match the archived hashes. For regular use, download the [0.4.0 package with MIT metadata](../packages/python/dist/omosaic-0.4.0-py3-none-any.whl).

All inputs use opaque, square-cornered rectangles. External methods use pinned core code adapted in a separate build directory. Their original license terms apply.

- [Python 0.4.0](../research/wheels/omosaic-0.4.0-py3-none-any.whl) provides classic and synthetic modes, with `palette="text"` for OMosaic.
- Screenwide uses the Rust [surface color](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/imaging/src/surface_colour.rs) and [zone palette](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/annotations/src/redact/palette.rs). A CPU evaluation of its [shader](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/compositor/src/shaders/redact.wgsl#L126-L151) can differ from GPU rounding.
- Sealpixel uses its [Rust kernel](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs#L216-L376) on the full-image grid, excluding other masks, with standard rounding for integer cells.
- Omasnap uses its [C++ sampling, randomization and drawing loops](https://github.com/omacom/omasnap/blob/b894dc8f794310247bad223a2f3f36aabf18a65a/src/capture.cpp#L946-L1049). A pixel buffer replaces Qt reads and writes. Scale equals target tile width divided by 12.

## Verification

The archive includes ground truth, candidate and target digests, submissions and scores. From the project root, verify 1,800 targets, 45 gallery strips and the introductory example offline. The original environment used macOS, Python 3, NumPy, Pillow 11.3.0 and system Arial. Encoder differences can change PNG digests.

```sh
cd compare/study
python3 -B verify.py
```

To rebuild anonymous packs in that directory, install Rust and clang++ with C++20 support. The build downloads upstream files pinned by SHA-256.

```sh
out=$(mktemp -d)
python3 -B build.py "$out"
python3 -B trial.py "$out"
```
