"""Vẽ icon PWA (PNG) từ logo 1.17: dải giấy gấp thành chữ N, nét cuối cháy thành lửa. Cần Pillow.  python -I tools/make_icons.py
Khớp từng toạ độ với icons/icon.svg (viewBox 512)."""
import pathlib
from PIL import Image, ImageDraw

OUT = pathlib.Path(__file__).resolve().parent.parent / "icons"
RED, PAPER, AMBER = "#A81C21", "#FDFBF4", "#D99A3C"

# Mỗi hình = điểm đầu + chuỗi đoạn cubic (c1, c2, p) — giống hệt path trong icon.svg. Cạnh thẳng là danh sách điểm.
STEM = [(112, 148), (198, 148), (198, 412), (112, 412)]
FOLD = [(197, 148), (315, 298), (315, 412), (197, 262)]
FLAME = ((314, 256), [((314, 196), (360, 172), (350, 92)), ((392, 124), (400, 186), (400, 246))])
FLAME_FOOT = [(400, 412), (314, 412)]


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
        scale, off = 0.88, W * 0.06
    else:
        d.rounded_rectangle([0, 0, W - 1, W - 1], radius=104 * k, fill=RED)
        scale, off = 1.0, 0
    f = lambda x, y: (off + x * k * scale, off + y * k * scale)
    d.polygon([f(*p) for p in FOLD], fill=AMBER)
    d.polygon([f(*p) for p in STEM], fill=PAPER)
    d.polygon(poly(FLAME, f) + [f(*p) for p in FLAME_FOOT], fill=PAPER)
    return img.resize((size, size), Image.LANCZOS)


draw(192, False).save(OUT / "icon-192.png")
draw(512, False).save(OUT / "icon-512.png")
draw(512, True).save(OUT / "icon-maskable-512.png")
print("ok")
