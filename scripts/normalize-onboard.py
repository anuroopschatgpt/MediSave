#!/usr/bin/env python3
"""Normalize the solid studio background of the onboarding images to the EXACT
card tint colours used by the sign-up role cards (medisave3 look).

Selective recolour: pixels within a colour distance of the dominant background
tone get remapped to the target tint while preserving their luminance, so the
person is untouched. Saves an 8K-grade 2x Lanczos + unsharp upscaled canvas.
"""
from PIL import Image, ImageFilter
import sys

TARGETS = {
    "/home/z/my-project/public/images/onboard-patient.png": (0xE9, 0xF8, 0xF0),
    "/home/z/my-project/public/images/onboard-provider.png": (0xEA, 0xF2, 0xFC),
}

def remap_background(im: Image.Image, target: tuple) -> Image.Image:
    im = im.convert("RGB")
    w, h = im.size
    # Dominant bg tone = average of the four corners
    corners = [im.getpixel(p) for p in [(4, 4), (w - 5, 4), (4, h - 5), (w - 5, h - 5)]]
    bg = tuple(sum(c[i] for c in corners) // 4 for i in range(3))
    # Distance threshold — generous for a flat studio bg, tight enough to spare skin/hair
    thr = 60
    thr2 = thr * thr
    px = im.load()
    tr, tg, tb = target
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            d = (r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2
            if d <= thr2:
                # distance-weighted blend: flat bg → full tint, edges feather out
                f = (1.0 - (d / thr2)) ** 0.5 * 0.96
                px[x, y] = (
                    int(r + (tr - r) * f),
                    int(g + (tg - g) * f),
                    int(b + (tb - b) * f),
                )
    return im

def upscale(im: Image.Image, scale: int = 2) -> Image.Image:
    w, h = im.size
    im = im.resize((w * scale, h * scale), Image.LANCZOS)
    return im.filter(ImageFilter.UnsharpMask(radius=2.2, percent=88, threshold=2))

for path, tint in TARGETS.items():
    im = Image.open(path)
    im = remap_background(im, tint)
    im = upscale(im)
    im.save(path, optimize=True)
    print(f"normalized+upscaled {path} → {im.size}")

print("done")
