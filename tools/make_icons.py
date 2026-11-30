"""Vẽ icon PWA (PNG) từ logo v7: con triện đỏ + ngọn lửa khoét giấy + đốm tàn. Cần Pillow.  python -I tools/make_icons.py
Khớp từng toạ độ với icons/icon.svg (viewBox 512)."""
import pathlib
from PIL import Image, ImageDraw

OUT = pathlib.Path(__file__).resolve().parent.parent / "icons"
RED, PAPER = "#A81C21", "#FDFBF4"

# Mỗi hình = điểm đầu + chuỗi đoạn cubic (c1, c2, p) — giống hệt path trong icon.svg
FLAME = ((256, 100), [((300, 166), (372, 214), (372, 312)), ((372, 382), (320, 424), (256, 424)),
                      ((192, 424), (140, 382), (140, 312)), ((140, 254), (178, 222), (196, 176)),
                      ((214, 214), (232, 232), (250, 238)), ((246, 190), (236, 148), (256, 100))])
CORE = ((256, 400), [((222, 400), (200, 378), (200, 346)), ((200, 312), (226, 292), (244, 264)),
                     ((258, 298), (298, 312), (298, 352)), ((298, 380), (280, 400), (256, 400))])
SPARK = (340, 146, 20)


def poly(shape, f, steps=40):
    (x0, y0), segs = shape
    pts = [f(x0, y0)]
    for (c1, c2, p) in segs:
        for i in range(1, steps + 1):
            t = i / steps; u = 1 - t
            x = u**3 * x0 + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t**3 * p[0]
            y = u**3 * y0 + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t**3 * p[1]
            pts.append(f(x, y))
        x0, y0 = p
    return pts


def draw(size, maskable):
    s = 4
    W = size * s
    img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    k = W / 512
    if maskable:
        d.rectangle([0, 0, W, W], fill=RED)
        scale, off = 0.72, W * 0.14
    else:
        d.rounded_rectangle([0, 0, W - 1, W - 1], radius=96 * k, fill=RED)
        scale, off = 1.0, 0
    f = lambda x, y: (off + x * k * scale, off + y * k * scale)
    d.polygon(poly(FLAME, f), fill=PAPER)
    d.polygon(poly(CORE, f), fill=RED)
    cx, cy = f(SPARK[0], SPARK[1]); r = SPARK[2] * k * scale
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=PAPER)
    return img.resize((size, size), Image.LANCZOS)


draw(192, False).save(OUT / "icon-192.png")
draw(512, False).save(OUT / "icon-512.png")
draw(512, True).save(OUT / "icon-maskable-512.png")
print("ok")
