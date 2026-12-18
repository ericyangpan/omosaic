# OMosaic for Python

[English](README.md) · **简体中文**

Python 3.9+ 的截图文字打码库，使用 Pillow 和 NumPy 在本地处理静态图片。保护目标是用户框选的文字。人脸、照片、二维码等图像信息的可恢复性不在评估范围内。运行时无需浏览器或 Node.js。

## 安装

在下载的 wheel 所在目录运行以下命令。pip 会安装所需依赖。

```sh
python3 -m pip install ./omosaic-0.4.0-py3-none-any.whl
```

在 OMosaic 项目根目录也可执行 `python3 -m pip install ./packages/python`。本版本尚未发布到 PyPI。

## Pillow

```python
from PIL import Image, ImageOps
from omosaic import mosaic

with Image.open("input.png") as source:
    image = ImageOps.exif_transpose(source)
    result = mosaic(
        image,
        regions=[(20, 30, 220, 48), (20, 120, 160, 48)],
        block_size=16,
        palette="text",
    )
    result.save("output.png")
```

示例要求图像至少为 240 × 168 像素。按校正方向后的图像坐标选区。每个矩形依次为左上角 x、y、宽度、高度，单位为整像素。至少提供一个矩形，所有矩形都必须在图内。重叠时按顺序覆盖，各选区从同一份原图取色。

## 文字与背景

`palette="text"` 对应网页默认的「区分底色」。它按清晰的横向、纵向纯色边界划分矩形，对每块独立估色并重新绘制。白色和绿色气泡可使用不同的色阶，纯色间隔保持纯色。它不做 OCR，也不会按笔画抠图或补盖框外文字。请完整框住敏感文字并留出边缘。

0.4.0 对检测到的渐变仅使用选区外沿估计背景。请为文字留出干净的边缘，尤其是 JPEG 图片。纯色面板的边界会粗略对齐，交界的方块按覆盖面积融合相邻合成色。小选区、复杂纹理或压缩噪声可能使估计失准。没有可靠的分区时按整框取色。背景估计仍会保留布局、宽度及颜色线索。高敏感信息建议用固定范围覆盖文字和边界，使用与原文无关的固定配色或不透明纯色遮盖。

## NumPy 和可复现测试

```python
import numpy as np
from omosaic import mosaic

image = np.zeros((72, 256, 3), dtype=np.uint8)
result = mosaic(
    image,
    regions=[dict(x=0, y=0, width=256, height=72, seed=(31415, 92653))],
    block_size=12,
    palette={"base": "#ffffff", "ink": "#202020"},
)
```

- `mosaic(image, regions, *, block_size=16, palette="auto", mode="synthetic")` 保留输入。Pillow 的普通 RGB、RGBA 图片返回同模式新图片，含透明色键的 RGB PNG 和其他模式先转 RGBA。NumPy 输入须为 H × W × 3 或 H × W × 4 的 uint8 RGB 或 RGBA 数组，返回同尺寸新数组。OpenCV 的 BGR 数据需先转 RGB。
- 选区外像素保持不变，包括透明通道中的 RGB。选区内透明像素按白底合成，输出不透明。仅处理当前帧，结果不复制原始 EXIF 等文件元数据。
- `block_size` 为至少 2 的整数。默认合成模式为每个选区独立生成随机种子。用 `mode="classic"` 可生成传统均值马赛克对照。
- 库默认的 `palette="auto"` 根据选区整体颜色生成一套色阶。固定配色接受含 `base` 和 `ink` 的字典，颜色为 #rrggbb。传统模式始终使用原图均值。
- `new_seed()` 返回两个无符号 32 位整数。复验时可在选区字典中提供 `seed`。比较不同实现时使用相同的解码后 RGBA 字节、参数和种子。不同 JPEG 解码器可能产生像素差异。
- `tones(base, ink)` 返回六档过渡色。`palette_of(crop)` 估算整个输入的色板。重复渲染时可将其返回值传给 `palette`，此色板会应用到所有选区。更改图片或取色范围后应重新计算。

自动取色可能透露原文色差。需要避免这一影响时，可指定与敏感内容无关的固定配色。检查选区边缘、框外压缩痕迹和上下文，避免遗漏敏感信息。

## 许可协议

[MIT](LICENSE) © 2026 OMosaic contributors。分发本库的副本或实质性部分时，请保留版权及许可声明。
