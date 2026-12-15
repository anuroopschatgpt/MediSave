"""Detect the white circular arrow button position in medisave5.png.

Scans the bottom third of the image for the large white circle (high R,G,B,
low saturation) and reports its centre as a fraction of image width/height.
"""
from PIL import Image
import numpy as np

img = Image.open("/home/z/my-project/upload/medisave5.png").convert("RGB")
W, H = img.size
arr = np.asarray(img).astype(int)

# The arrow is a solid white disc in the bottom-right, on the green wave.
# Scan the bottom-right quadrant and find the DENSEST white cluster via a
# coarse grid vote, then refine with the blob's bounding box.
y0 = int(H * 0.80)
x0 = int(W * 0.55)
region = arr[y0:H, x0:W, :]
r, g, b = region[:, :, 0], region[:, :, 1], region[:, :, 2]
mask = (r > 240) & (g > 240) & (b > 240) & (abs(r - g) < 10) & (abs(g - b) < 10)

ys, xs = np.nonzero(mask)
if len(xs) == 0:
    print("no white blob found")
else:
    # Density-based centre: for each white pixel count neighbours within a
    # 40px window using a downsampled accumulator (fast + robust).
    step = 4
    acc = {}
    for y, x in zip(ys[::5], xs[::5]):
        key = (y // step, x // step)
        acc[key] = acc.get(key, 0) + 1
    # box sum via sorted keys — small enough to brute force the max window
    keys = np.array([[k[0], k[1], v] for k, v in acc.items()])
    ky, kx, kv = keys[:, 0], keys[:, 1], keys[:, 2]
    best, best_score = None, -1
    for cy_, cx_, v_ in zip(ky, kx, kv):
        score = kv[(abs(ky - cy_) <= 10) & (abs(kx - cx_) <= 10)].sum()
        if score > best_score:
            best_score, best = score, (cy_, cx_)
    cy_, cx_ = best
    sel = (abs(ys // step - cy_) <= 10) & (abs(xs // step - cx_) <= 10)
    bx, by = xs[sel], ys[sel]
    cx = bx.min() + (bx.max() - bx.min()) / 2
    cy = by.min() + (by.max() - by.min()) / 2
    dia = max(bx.max() - bx.min(), by.max() - by.min())
    fx, fy = (x0 + cx) / W, (y0 + cy) / H
    print(f"image size: {W}x{H}")
    print(f"arrow blob bbox: x[{x0 + bx.min()},{x0 + bx.max()}] y[{y0 + by.min()},{y0 + by.max()}]")
    print(f"centre (full-img px): ({x0 + cx:.0f}, {y0 + cy:.0f})")
    print(f"centre fraction: x={fx:.4f}  y={fy:.4f}")
    print(f"diameter px: {dia}  ({dia / W:.4f} of width)")
