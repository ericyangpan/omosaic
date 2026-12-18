# Third-party notices

**English** · [简体中文](THIRD_PARTY_NOTICES.zh-hans.md) · [Project license](LICENSE)

The [five-method study](compare/README.md) uses OMosaic's own classic and synthetic implementations and three external renderers. The public gallery displays pre-rendered PNGs. The browser editor and the JavaScript and Python libraries use only OMosaic's implementations. Running the editor or [checking the archived results](compare/README.md#verification) requires no external renderer.

The [optional rebuild](compare/study/build.py) fetches source by commit and verifies SHA-256 digests. Each renderer builds in its own directory with the applicable license. These research binaries are local build products. OMosaic's MIT grant does not relicense upstream works, their adaptations or their marks.

## Screenwide

© 2026 overpolish · **GPL-3.0-or-later** · [License text](compare/study/licenses/Screenwide-GPL-3.0.txt) · [Upstream licensing](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/README.md#licence)

Revision `ab9afc61d16e862aeca8ec683efef78e766f75ca`. The SPDX headers of [surface color](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/imaging/src/surface_colour.rs), [zone palette](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/annotations/src/redact/palette.rs) and [redaction shader](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/compositor/src/shaders/redact.wgsl) specify GPL version 3 or later. Screenwide's separately licensed paid tools are outside this build.

The [Rust CPU adapter](compare/study/host.rs) adapts the shader's block selection and blending to opaque rectangular crops. It is distributed under GPL-3.0-or-later, with modification and attribution notices in the file. Keep these notices and the GPL text with redistributed copies. Conveying a compiled version also requires compliance with the corresponding-source provisions of the [GPL](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/LICENSE).

## Sealpixel

© 2026 nine feet UG (haftungsbeschränkt) · **BUSL-1.1** · [License and parameters](compare/study/licenses/Sealpixel-BUSL-1.1.txt) · [Upstream terms](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/LICENSE.md)

Revision `96769401ca0050489c1c37bec69c145f85fc22c8`. The [redaction kernel](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs) belongs to [sealpixel-core](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/Cargo.toml), which inherits the [workspace license](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/Cargo.toml). The study extracts the mosaic functions for local, non-production evaluation. The generated source and compiled copies carry Sealpixel's terms. Keep the full license conspicuous with each copy.

This is a source-available license with production restrictions. The additional grant covers individuals acting for themselves and qualifying organizations below EUR 1 million in gross revenue in the last completed financial year, counted across the group. Client work uses the client's revenue. **Even qualifying users cannot rely on that grant to offer third parties products or services incorporating or derived from Sealpixel primarily for image editing, cropping, annotation, redaction, watermarking or server-side rendering.** Check separate authorization before such use. The change to Apache-2.0 applies per version under the four-year schedule in the license.

## Omasnap

© 2026 Tobi Lütke · **MIT** · [Copyright and permission notice](compare/study/licenses/Omasnap-MIT.txt) · [Upstream license](https://github.com/omacom/omasnap/blob/b894dc8f794310247bad223a2f3f36aabf18a65a/LICENSE)

Revision `b894dc8f794310247bad223a2f3f36aabf18a65a`. The build extracts palette, randomization and drawing code from [capture.cpp](https://github.com/omacom/omasnap/blob/b894dc8f794310247bad223a2f3f36aabf18a65a/src/capture.cpp#L920-L1049) into a [pixel-buffer adapter](compare/study/host.cpp). Retain Omasnap's own copyright and permission notice in copies or substantial portions.

## Other dependencies

Pillow and NumPy are installed separately for Python. Their respective terms apply. Projects mentioned only in the [literature review](research/related-work.md) are references. Their inclusion there does not add code to OMosaic.
