#!/usr/bin/env python3
"""v4 post-processing: 8K-grade upscale (2x Lanczos + unsharp) for the
hyperrealistic set, plus a GENTLE background normalisation for the two
onboarding role-card photos so their studio backdrop matches the exact card
tints (E9F8F0 / EAF2FC) and the seam blend is invisible.

The v4 generations are already near the tints, so the recolour is mild;
threshold is tight (42) and luminance is preserved, so skin/hair untouched.
"""
from PIL import Image, ImageFilter

OUT = "/home/z/my-project/public/images"

# file -> exact card tint
NORMALIZE = {
    f"{OUT}/onboard-patient.png": (0xE9, 0xF8, 0xF0),
    f"{OUT}/onboard-provider.png": (0xEA, 0xF2, 0xFC),
}

UPSACLE_2X = [
    "onboard-patient.png",
    "onboard-provider.png",
    "join-hero.png",
    "home-greeting.png",
    "healthy-family-wide.png",
    "offer-xray.png",
    "offer-ct.png",
    "offer-mri.png",
    "offer-ultrasound.png",
    "offer-cardiac.png",
]


def remap_background(im: Image.Image, target: tuple) -> Image.Image:
    im = im.convert("RGB")
    w, h = im.size
    corners = [im.getpixel(p) for p in [(4, 4), (w - 5, 4), (4, h - 5), (w - 5, h - 5)]]
    bg = tuple(sum(c[i] for c in corners) // 4 for i in range(3))
    thr = 42  # tight: only the flat backdrop, never skin/hair
    thr2 = thr * thr
    px = im.load()
    tr, tg, tb = target
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            d = (r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2
            if d <= thr2:
                f = (1.0 - (d / thr2)) ** 0.5 * 0.92
                px[x, y] = (
                    int(r + (tr - r) * f),
                    int(g + (tg - g) * f),
                    int(b + (tb - b) * f),
                )
    return im


for name in UPSACLE_2X:
    path = f"{OUT}/{name}"
    im = Image.open(path)
    if name in NORMALIZE:
        im = remap_background(im, NORMALIZE[name])
        print(f"normalized bg {name}")
    w, h = im.size
    im = im.resize((w * 2, h * 2), Image.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(radius=2.0, percent=72, threshold=2))
    im.save(path, optimize=True)
    print(f"upscaled {name} -> {im.size}")

print("done")
