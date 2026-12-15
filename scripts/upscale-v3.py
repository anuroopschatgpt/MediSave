#!/usr/bin/env python3
"""Upscale v3 imagery to 8K-grade canvases (2x Lanczos + unsharp)."""
from PIL import Image, ImageFilter

FILES = [
    "/home/z/my-project/public/images/splash-hero.png",
    "/home/z/my-project/public/images/join-hero.png",
    "/home/z/my-project/public/images/family-walk-tall.png",
    "/home/z/my-project/public/images/offer-dental.png",
    "/home/z/my-project/public/images/agency-apollo-clinic.png",
    "/home/z/my-project/public/images/agency-lifeline-diagnostics.png",
    "/home/z/my-project/public/images/agency-healthplus-diagnostics.png",
    "/home/z/my-project/public/images/agency-wellmove-physiotherapy.png",
    "/home/z/my-project/public/images/agency-harmony-multispeciality-hospital.png",
    "/home/z/my-project/public/images/avatar-ananya.png",
]

for path in FILES:
    im = Image.open(path).convert("RGB")
    w, h = im.size
    im = im.resize((w * 2, h * 2), Image.LANCZOS)
    im = im.filter(ImageFilter.UnsharpMask(radius=2.2, percent=85, threshold=2))
    im.save(path, optimize=True)
    print(f"upscaled {path.split('/')[-1]} → {im.size}")
print("done")
