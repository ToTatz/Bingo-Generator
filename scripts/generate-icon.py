#!/usr/bin/env python3
"""Generate crisp application icon (icon.png & multi-resolution icon.ico)."""
import math
import os
from PIL import Image, ImageDraw

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "app", "assets")
os.makedirs(OUT_DIR, exist_ok=True)


def draw_star(draw, cx, cy, r_outer, r_inner, fill, outline=None):
    pts = []
    for i in range(10):
        angle = -math.pi / 2 + i * math.pi / 5
        r = r_outer if i % 2 == 0 else r_inner
        pts.append((cx + r * math.cos(angle), cy + r * math.sin(angle)))
    draw.polygon(pts, fill=fill, outline=outline)


def make_icon(size=512):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    pad = int(size * 0.05)
    radius = int(size * 0.18)

    # Shadow
    d.rounded_rectangle(
        [pad, pad + int(size * 0.02), size - pad, size - pad + int(size * 0.02)],
        radius=radius,
        fill=(60, 8, 14, 90),
    )

    # Festive red rounded card background
    d.rounded_rectangle(
        [pad, pad, size - pad, size - pad],
        radius=radius,
        fill=(192, 21, 37, 255),
        outline=(140, 14, 26, 255),
        width=max(2, size // 96),
    )

    # Gold ribbon header bar
    rx1, ry1 = int(size * 0.13), int(size * 0.14)
    rx2, ry2 = int(size * 0.87), int(size * 0.29)
    d.rounded_rectangle(
        [rx1, ry1, rx2, ry2],
        radius=int(size * 0.03),
        fill=(217, 160, 68, 255),
        outline=(158, 107, 30, 255),
        width=max(2, size // 128),
    )
    # Top highlight on ribbon
    d.rounded_rectangle(
        [rx1 + int(size * 0.015), ry1 + int(size * 0.012), rx2 - int(size * 0.015), ry1 + int(size * 0.045)],
        radius=int(size * 0.015),
        fill=(242, 212, 134, 150),
    )

    # Tiny holly accent on ribbon top-left
    hx, hy = rx1 + int(size * 0.03), ry1 + int(size * 0.01)
    leaf_r = int(size * 0.045)
    d.ellipse([hx - leaf_r, hy - leaf_r * 0.5, hx + leaf_r * 0.3, hy + leaf_r * 0.7], fill=(49, 122, 42, 255), outline=(28, 70, 24, 255), width=max(1, size // 180))
    d.ellipse([hx - leaf_r * 0.3, hy - leaf_r * 0.7, hx + leaf_r, hy + leaf_r * 0.5], fill=(64, 148, 52, 255), outline=(28, 70, 24, 255), width=max(1, size // 180))
    br = max(3, int(size * 0.018))
    for dx, dy in [(-br, br * 0.5), (br * 0.8, br * 0.4), (0, -br * 0.5)]:
        d.ellipse([hx + dx - br, hy + dy - br, hx + dx + br, hy + dy + br], fill=(224, 30, 42, 255))

    # 3x3 crisp white Bingo grid
    gx1, gy1 = int(size * 0.16), int(size * 0.35)
    gx2, gy2 = int(size * 0.84), int(size * 0.86)
    gw = gx2 - gx1
    gh = gy2 - gy1
    d.rounded_rectangle(
        [gx1, gy1, gx2, gy2],
        radius=int(size * 0.03),
        fill=(255, 255, 255, 255),
        outline=(90, 122, 117, 255),
        width=max(3, size // 80),
    )

    # Grid inner dividers
    line_w = max(2, size // 96)
    for i in (1, 2):
        x = gx1 + int(gw * i / 3)
        y = gy1 + int(gh * i / 3)
        d.line([(x, gy1), (x, gy2)], fill=(90, 122, 117, 255), width=line_w)
        d.line([(gx1, y), (gx2, y)], fill=(90, 122, 117, 255), width=line_w)

    # Diagonal bingo marks (subtle festive circles + golden center star)
    for r, c in [(0, 0), (2, 2)]:
        cx = gx1 + int(gw * (c + 0.5) / 3)
        cy = gy1 + int(gh * (r + 0.5) / 3)
        rad = int(min(gw, gh) * 0.10)
        d.ellipse([cx - rad, cy - rad, cx + rad, cy + rad], fill=(192, 21, 37, 220))

    cx = gx1 + gw // 2
    cy = gy1 + gh // 2
    draw_star(d, cx, cy, min(gw, gh) * 0.135, min(gw, gh) * 0.058, fill=(217, 160, 68, 255), outline=(140, 92, 22, 255))

    return img


if __name__ == "__main__":
    img = make_icon(512)
    png_path = os.path.join(OUT_DIR, "icon.png")
    ico_path = os.path.join(OUT_DIR, "icon.ico")
    img.save(png_path, format="PNG")
    img.save(ico_path, format="ICO", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print("Generated:", png_path, ico_path)
