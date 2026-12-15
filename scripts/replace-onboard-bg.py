#!/usr/bin/env python3
"""Replace the textured studio backdrops of the two onboarding role-card
photos with the EXACT card tints (E9F8F0 mint / EAF2FC blue), using border
region-growing (handles textured/gradient backdrops), alpha feathering, then
an 8K-grade 2x Lanczos + unsharp upscale. The people themselves are untouched.
"""
from PIL import Image, ImageFilter
from collections import deque

TARGETS = {
    "/home/z/my-project/public/images/onboard-patient.png": (0xE9, 0xF8, 0xF0),
    "/home/z/my-project/public/images/onboard-provider.png": (0xEA, 0xF2, 0xFC),
}


def build_bg_mask(im: Image.Image) -> Image.Image:
    """1 = background, 0 = person. Region-grow from all four borders."""
    im = im.convert("RGB")
    w, h = im.size
    px = im.load()
    mask = bytearray(w * h)  # 0 unknown, 1 bg
    step_tol = 30 * 30      # neighbour-to-neighbour tolerance (squared)
    seed_tol = 70 * 70      # tolerance vs the median border tone (squared)

    # Median border tone as the seed reference
    samples = []
    for x in range(0, w, 7):
        samples.append(px[x, 0]); samples.append(px[x, h - 1])
    for y in range(0, h, 7):
        samples.append(px[0, y]); samples.append(px[w - 1, y])
    ch = list(zip(*samples))
    med = tuple(sorted(c)[len(c) // 2] for c in ch)

    def close2(a, b, tol2):
        return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 <= tol2

    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if close2(px[x, y], med, seed_tol) and not mask[y * w + x]:
                mask[y * w + x] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if close2(px[x, y], med, seed_tol) and not mask[y * w + x]:
                mask[y * w + x] = 1
                q.append((x, y))

    while q:
        x, y = q.popleft()
        c = px[x, y]
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h:
                i = ny * w + nx
                if not mask[i] and close2(px[nx, ny], c, step_tol):
                    mask[i] = 1
                    q.append((nx, ny))

    m = Image.frombytes("L", (w, h), bytes(bytearray(255 if v else 0 for v in mask)))
    # Feather the cutout edge so hair strands blend into the tint
    return m.filter(ImageFilter.GaussianBlur(1.6))


def tinted(im: Image.Image, mask: Image.Image, target: tuple) -> Image.Image:
    bg = Image.new("RGB", im.size, target)
    return Image.composite(bg, im.convert("RGB"), mask)


for path, tint in TARGETS.items():
    im = Image.open(path)
    mask = build_bg_mask(im)
    out = tinted(im, mask, tint)
    w, h = out.size
    out = out.resize((w * 2, h * 2), Image.LANCZOS)
    out = out.filter(ImageFilter.UnsharpMask(radius=2.0, percent=72, threshold=2))
    out.save(path, optimize=True)
    print(f"bg-replaced + upscaled {path.split('/')[-1]} -> {out.size}")

print("done")
