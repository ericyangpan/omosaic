# Related approaches to synthetic screenshot masking

**English** · [简体中文](related-work.zh-hans.md) · [Research index](README.md)

17 December 2026 · OMosaic 0.4.0 · [Paired measurements](classic-04.md)

This source review compares published code, test assertions and product descriptions. The linked revisions may differ from released packages. The separate [five-method study](../compare/README.md) describes the local comparison and its scope.

## Four designs

| Project | How it generates pixels | Implications |
| --- | --- | --- |
| [Screenwide](https://github.com/overpolish/screenwide) | Estimates the background outside the region. Coarse horizontal zones supply up to two contrasting colors each. The seed and tile coordinates set the blend. | Retains local color changes along a line. Empty zones may stand out and colors can merge across lines. |
| [Sealpixel](https://www.npmjs.com/package/@sealpixel/plugin-redact) | Interpolates the average colors of four outside bands and changes brightness by coordinate. Other masks in the same stage are excluded. | With fixed external pixels, parameters and geometry, internal text should not affect output. The fallback is medium gray. |
| [Omasnap](https://github.com/omacom/omasnap) | Samples the whole box into 64 RGB buckets, retains up to six frequent bucket means and assigns colors randomly. | The palette can depend on the text. A box spanning two bubbles shares one palette. |
| [OpenCircle](https://github.com/AmerAlreyahi/OpenCircle) | Pixelate mixes quantized ink and background with seeded texture at two scales. Soft estimates the background externally. | The modes have different dependencies. Pixelate uses colors inside the box. |

### Screenwide

The [native renderer](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/annotations/src/redact/native.rs#L106-L140) estimates background from surrounding pixels. [Zones](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/annotations/src/redact/palette.rs#L58-L99) have a size bounded below by the region height and two tile widths. The [palette filter](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/annotations/src/redact/palette.rs#L166-L186) uses a 2% threshold. The [shader](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/compositor/src/shaders/redact.wgsl#L126-L151) chooses colors and blend weights per tile.

The [tests](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/export/src/render_tests/redact_attack_tests.rs#L51-L84) use four target numbers under three glyph conditions and three grid widths. Each target is compared with 10,000 candidates. The [classic control](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/export/src/render_tests/redact_attack_tests.rs#L193-L208) allows at most ten matches under its stroke-count rule. The [synthetic assertion](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/export/src/render_tests/redact_attack_tests.rs#L277-L334) requires all 10,000 to remain at least as likely as the target. This is a candidate count for four targets, distinct from first-choice accuracy among 16 options.

### Sealpixel

The [guide](https://docs.sealpixel.dev/guide/assisted-redaction) and [sampling code](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs#L216-L286) show deterministic coordinate-based brightness. The [processing order](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs#L35-L78) marks regions before mosaic processing and other effects that may sample across boundaries. The [single-mask test](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs#L706-L735) replaces internal pixels and compares complete results. [Full-image and multi-mask tests](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs#L831-L923) cover unavailable external colors and processing order. Visible stroke fragments, JPEG artifacts and repeated information outside a mask remain possible clues.

The [package manifest](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/packages/plugins/redact/package.json) lists BUSL-1.1 and the [project](https://github.com/9feet/sealpixel#licence) describes the software as source available.

### Omasnap and OpenCircle

The [Omasnap fill](https://github.com/omacom/omasnap/blob/b894dc8f794310247bad223a2f3f36aabf18a65a/src/capture.cpp#L946-L1049) discards sample locations. Frequency affects inclusion in the palette, while pseudorandom indices control the final tile mix. [OpenCircle sampling](https://github.com/AmerAlreyahi/OpenCircle/blob/ee15d8d4ca759f449a951adfb34084d89c1e2e0d/src/features/snip/annotate/blur.rs#L1219-L1248) takes the most frequent exact color as the base and estimates ink from the 2% most contrasting pixels. [Quantization](https://github.com/AmerAlreyahi/OpenCircle/blob/ee15d8d4ca759f449a951adfb34084d89c1e2e0d/src/features/snip/annotate/blur.rs#L415-L465) and [texture generation](https://github.com/AmerAlreyahi/OpenCircle/blob/ee15d8d4ca759f449a951adfb34084d89c1e2e0d/src/features/snip/annotate/blur.rs#L1169-L1216) are separate. The [candidate test](https://github.com/AmerAlreyahi/OpenCircle/blob/ee15d8d4ca759f449a951adfb34084d89c1e2e0d/src/features/snip/annotate/tests.rs#L655-L732) uses a [Frost helper](https://github.com/AmerAlreyahi/OpenCircle/blob/ee15d8d4ca759f449a951adfb34084d89c1e2e0d/src/features/snip/annotate/tests.rs#L253-L259), so it does not measure Pixelate directly.

## Other approaches

- [Fastgrab](https://github.com/mherkazandjian/fastgrab/blob/fb5a1d16cf5388bfd833fb3de3a0f5c66450007e/fastgrab/effects.py#L639-L712) offers random colors and shuffled tile averages. The latter preserves the overall distribution.
- [Anonymiser](https://github.com/Yasirdora/anonymiser/blob/bc7bebf330d8af226fef607eb9a99e0c45d7120e/README.md#L42-L43) calls one mode synthetic mosaic. Its [implementation](https://github.com/Yasirdora/anonymiser/blob/bc7bebf330d8af226fef607eb9a99e0c45d7120e/src/redact/apply.ts#L282-L344) adds offsets to local RGBA means.
- [Greenshot](https://github.com/greenshot/greenshot/blob/c51715c05ec7c0496ef89347b86664a077272f25/src/Greenshot.Editor/Drawing/Filters/PixelizationFilter.cs#L118-L244) changes boundaries and adds noise to tile means and pixels, largely sparing flat areas.
- [Voidshot](https://github.com/relaxcorp/voidshot/blob/3714079f25a4b95a4747dcda65b61e92edbbfdbf/src/redact.ts#L141-L158) generates seeded gray tiles with small hue shifts.
- [Glossyshots](https://github.com/abg5f/Glossyshots/blob/2353fb4cab4126726549ccd2d64e01b8e2045c96/src/editor/redact.ts#L108-L183) reconstructs a smooth background from four outside edges and adds artificial text lines and noise.
- [Reduct Secure Blur](https://reduct.video/blog/secure-blur/) describes generating a blur-like cover from outside pixels while leaving context and mask shape visible.

[Hill et al. (2016)](https://hovav.net/ucsd/papers/hzss16.html) studied recovery from pixelation and blur. [Fan (2018)](https://par.nsf.gov/servlets/purl/10081774#page=6) calibrated Laplace noise to a privacy parameter. A [third-party Python implementation](https://github.com/kkodoo/dp-pix) is also available. Random texture and blind-test accuracy alone establish no differential privacy guarantee.

## OMosaic 0.4.0

The [adaptive implementation](../packages/javascript/omosaic.js#L257-L366) estimates gradients from the inside perimeter. Flat panels use horizontal and vertical partitions with internal edges snapped to 32 px horizontally and 8 px vertically. It blends colors around boundaries and can fall back to whole-region sampling. In the [paired study](classic-04.md), a fixed seed produced identical output across all 16 alternatives on 267 of 300 questions. The other 33 produced two outputs each, all on variable-width bubbles.

The JavaScript and Python APIs support repeatable tests of gradients, bubble boundaries and texture changes. The sources do not establish priority or a universal ranking. Useful controls vary interiors, edges and whole regions separately, compare fixed and variable widths, reverse the order of overlapping masks and include both partial and full-image selections. Full-image masks leave external samplers without data.
