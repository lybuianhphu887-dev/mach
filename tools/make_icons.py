"""Vẽ icon PWA (PNG) theo bảng màu ấm v3. Cần Pillow.  python -I tools/make_icons.py"""
import pathlib
from PIL import Image, ImageDraw

OUT = pathlib.Path(__file__).resolve().parent.parent / "icons"
PAPER, B1, B2, B3, THREAD = "#FDFBF4", "#F8EBAB", "#F7D87F", "#F2A33A", "#BE1A1A"


def draw(size, maskable):
    s = 4
    W = size * s
    img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    k = W / 512
    if maskable:
        d.rectangle([0, 0, W, W], fill=PAPER)
        scale, off = 0.72, W * 0.14
    else:
        d.rounded_rectangle([0, 0, W - 1, W - 1], radius=112 * k, fill=PAPER)
        scale, off = 1.0, 0
    f = lambda v: off + v * k * scale
    for x, c in ((72, B1), (208, B2), (344, B3)):
        d.rounded_rectangle([f(x), f(208), f(x + 96), f(304)], radius=20 * k * scale, fill=c)
    d.line([f(120), f(256), f(392), f(256)], fill=PAPER, width=round(28 * k * scale))
    d.line([f(120), f(256), f(392), f(256)], fill=THREAD, width=round(16 * k * scale))
    return img.resize((size, size), Image.LANCZOS)


draw(192, False).save(OUT / "icon-192.png")
draw(512, False).save(OUT / "icon-512.png")
draw(512, True).save(OUT / "icon-maskable-512.png")
print("ok")
