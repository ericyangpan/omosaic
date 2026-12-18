# 第三方许可声明

[English](THIRD_PARTY_NOTICES.md) · **简体中文** · [项目许可证](LICENSE)

[五种算法对比实验](compare/README.zh-hans.md)使用 OMosaic 自有的传统与合成马赛克实现，以及三种第三方算法。网页图库展示预先生成的 PNG，在线编辑器、JavaScript 库和 Python 库仅使用 OMosaic 自有实现。使用编辑器或[核验归档结果](compare/README.zh-hans.md#本地复核)均无需运行第三方算法。

[可选的实验构建脚本](compare/study/build.py)按提交版本获取源码并核验 SHA-256。各算法在独立目录内编译，并附各自的许可全文。生成的实验二进制文件仅用于本地复验。OMosaic 的 MIT 授权不改变上游代码、改编部分及相关品牌的权利归属。

## Screenwide

© 2026 overpolish · **GPL-3.0-or-later** · [协议全文](compare/study/licenses/Screenwide-GPL-3.0.txt) · [上游授权说明](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/README.md#licence)

固定版本 `ab9afc61d16e862aeca8ec683efef78e766f75ca`。[背景取色](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/imaging/src/surface_colour.rs)、[分区色板](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/annotations/src/redact/palette.rs)和[着色器](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/src-tauri/crates/compositor/src/shaders/redact.wgsl)的文件头均标注 GPL 第 3 版或更高版本。本实验未使用另行授权的付费工具。

[Rust CPU 适配文件](compare/study/host.rs)将着色器的色块选择与混合逻辑改写为不透明矩形的 CPU 运算。该文件按 GPL-3.0-or-later 发布，文件头标有改动和署名信息。再分发时须保留相应声明和 GPL 全文。分发编译产物还须遵守 [GPL](https://github.com/overpolish/screenwide/blob/ab9afc61d16e862aeca8ec683efef78e766f75ca/LICENSE) 对提供对应源码的要求。

## Sealpixel

© 2026 nine feet UG (haftungsbeschränkt) · **BUSL-1.1** · [协议全文及附加条款](compare/study/licenses/Sealpixel-BUSL-1.1.txt) · [上游许可](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/LICENSE.md)

固定版本 `96769401ca0050489c1c37bec69c145f85fc22c8`。[打码内核](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/src/kernels/redact.rs)属于 [sealpixel-core](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/crates/sealpixel-core/Cargo.toml)，继承[工作区许可](https://github.com/9feet/sealpixel/blob/96769401ca0050489c1c37bec69c145f85fc22c8/Cargo.toml)。实验提取马赛克函数，仅用于本地、非生产环境评测。生成的源码及编译副本受 Sealpixel 条款约束，每份副本均须醒目展示其完整协议。

该协议允许查看源码，对生产使用设有限制。附加授权适用于为自己使用的自然人，以及最近一个完整财年集团总收入低于 100 万欧元的合资格组织。受托开发按客户的收入判断。**即使符合上述门槛，也不能凭这项附加授权，对外提供包含 Sealpixel 或由其衍生、以图片编辑、裁剪、标注、打码、加水印或服务端图像渲染为主要用途的产品或服务。** 如有此类用途，需另行核实授权。各版本按许可载明的四年期限分别转为 Apache-2.0。

## Omasnap

© 2026 Tobi Lütke · **MIT** · [版权与许可声明](compare/study/licenses/Omasnap-MIT.txt) · [上游许可](https://github.com/omacom/omasnap/blob/b894dc8f794310247bad223a2f3f36aabf18a65a/LICENSE)

固定版本 `b894dc8f794310247bad223a2f3f36aabf18a65a`。构建时从 [capture.cpp](https://github.com/omacom/omasnap/blob/b894dc8f794310247bad223a2f3f36aabf18a65a/src/capture.cpp#L920-L1049) 提取色板、随机化及绘制逻辑，接入[像素缓冲区适配文件](compare/study/host.cpp)。分发副本或实质性部分时须保留 Omasnap 自身的版权与许可声明。

## 其他依赖

Python 使用单独安装的 Pillow 和 NumPy，分别适用各自的许可。仅在[相关方案调研](research/related-work.zh-hans.md)中引用的项目没有因此引入 OMosaic 的代码包。
