# Screenshot text redaction · What can pixels reveal?

**English** · [简体中文](text-redaction.zh-hans.md) · [Research index](README.md)

16 December 2026 · Initial design study · Static screenshots

> The fixed texture here used a palette independent of the source. The [editor](../README.md) samples the selected region in Adaptive mode. The zero-bit result does not apply to that mode.

## Evidence and scope

The archived [OpenAI release notes](https://help.openai.com/en/articles/6825453-chatgpt-release-notes) provided no text recovery rate. A [V2EX thread](https://www.v2ex.com/t/1264816) and a [WeChat case report](https://www.beating.news/flash/383098) described examples with visible context, uncertain names and no common denominator. These reports cannot establish a general success rate or isolate the contribution of a model, tools, prompting and context.

[Hill et al. (PoPETs 2016)](https://hovav.net/ucsd/papers/hzss16.html) studied text recovery under different fonts, grids, offsets and noise. [Bishop Fox (2022)](https://bishopfox.com/blog/unredacter-tool-never-pixelation) demonstrated pixelation risks in practice. [Story Beyond the Eye (PoPETs 2023)](https://petsymposium.org/popets/2023/popets-2023-0069.pdf) documented clues in neighboring glyph positions in PDFs. Chat bubble width and adjacent text can also provide clues in screenshots, though the PDF measurements cannot be transferred directly.

## Why tile averages matter

For black text on white, mean gray is approximately `255 × (1 − stroke coverage)`. An average discards detail but can distinguish strings from a limited list. Two example labels reduced to two tiles gave [237, 243] and [237, 244]. A single gray level is hard to see but can survive in a file. Resampling or compression can remove that difference. Distinguishing outputs, selecting the correct candidate and guessing from context are separate outcomes.

## Controlled measurements

The [script](measure.py) used 32 possible Chinese characters at each of two positions, giving 1,024 equally weighted fictional labels per font. Black text at 24 px was centered on a 96 × 48 white grayscale canvas. A top-left grid used rounded 8-bit means, with partial tiles weighted by actual pixels. A single public texture replaced the whole canvas in the fixed control.

| Method | Hiragino W3 distinct | Hiragino unique | Heiti TC Light distinct |
| --- | ---: | ---: | ---: |
| 4, 8, 12 or 16 px means | 1,024 | 1,024 | 1,024 |
| 24 px | 899 | 780 | 928 |
| 24 px shifted 4 px | 1,024 | 1,024 | 1,024 |
| 32 px | 1,024 | 1,024 | 1,022 |
| 48 px (two tiles) | 110 | 4 | 99 |
| One mean | 11 | 0 | 10 |
| Gaussian radius 12 | 1,024 | 1,024 | 1,024 |
| Solid | 1 | 0 | 1 |
| Fixed texture | 1 | 0 | 1 |

A single level of gray counts as a difference. The blurred output retained full resolution. These counts measure distinct outputs under known conditions. The study did not test model accuracy on real images. The 24 and 32 px grids have different boundaries. Moving text relative to a fixed grid can also change the counts.

For this deterministic mapping, empirical output entropy `H(Y) = −Σ p(y) log₂ p(y)` equals mutual information with the source label. Hiragino gave 6.392 bits for two tiles, 3.032 bits for a single mean and zero for fixed replacement. Random patterns contribute entropy of their own, so their output entropy alone cannot measure leakage.

## JPEG before masking

The same mask covered the union of nonwhite pixels across all labels within a font. The Hiragino bounds were `[24,72) × [13,37)`. The comparison used entire files and grayscale JPEG quality 85.

| Order | Hiragino files | Heiti files |
| --- | ---: | ---: |
| Mask before PNG | 1 | 1 |
| Mask before JPEG | 1 | 1 |
| JPEG first then mask to PNG | 1,024 | 1,024 |
| Same with 4 px margin | 1,024 | 1,024 |
| Same with 8 px margin | 1 | 1 |

The [JPEG redaction study](https://pmc.ncbi.nlm.nih.gov/articles/PMC4478853/) discusses block boundaries. Earlier compression can affect pixels outside a glyph. **The 8 px margin worked only for this test.** Color subsampling, sharpening, resizing and repeated encoding can all change the required extent. Prefer original screenshots and cover a full field, row or panel where appropriate.

## Design target for a source-independent mask

Assume the recipient has the export and knows the algorithm, font, grid, seed and visible context. Access to the original file, device or editor project is outside this model. Fix the mask, public style and all pixels outside it. Changing any covered content should then leave every exported byte identical. Width, JPEG residue, quotes and replies are separate channels.

1. Choose all masks at source resolution. Round outward, include shadows and antialiasing, merge overlaps and cover before resampling. A fixed field or row can hide message length, including the bubble edge and wrapping.
2. Copy only public pixels onto a fresh canvas. Fill each region opaquely. Use a predetermined palette and independent seed for texture. Keep rounded edges inside a solid base. Averages, shuffled tiles, jitter and noise can retain source statistics.
3. Export a fresh, flattened RGB file without source metadata, thumbnails, layers or edit history. Use those same pixels for sharing, copying and previews. The [aCropalypse incident](https://blog.cloudflare.com/how-cloudflare-images-addressed-the-acropalypse-vulnerability/) illustrates why trailing file data matters.
4. Test pixel and byte equality after changing text, noise, transparency and metadata. Check margins after layout and compression changes. Compare multiple releases of one image to find gaps in their shared coverage.

[Zhetu](https://apps.apple.com/us/app/zhetu-photo-chat-redactor/id6836577713) described a similar opaque layer with synthetic texture. This was a vendor description. For automatic detection, measure the share of images with any missed sensitive field, including duplicates and quoted messages, as discussed in [LeakageBench](https://aclanthology.org/2026.findings-emnlp.2350/). For contextual tests, compare equal-area solid, synthetic and classic masks with fixed-field coverage. Report exact matches, character errors and abstentions separately. Video frames and PDF text layers require separate handling.

The original environment used macOS, Pillow 11.3.0, NumPy 2.0.2, FreeType 2.13.3 and libjpeg-turbo 3.1.1.

## Data and code

[measure.py](./measure.py)

## Reproduction

Run from the repository root. These commands may regenerate local outputs. See the [environment notes](README.md#reproduction) for dependencies.

```sh
python3 -B research/measure.py
python3 -B research/measure.py "/System/Library/Fonts/STHeiti Light.ttc"
```
