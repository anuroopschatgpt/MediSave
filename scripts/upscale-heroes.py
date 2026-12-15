"""Upscale opening-page heroes 2x with Lanczos + gentle unsharp for an 8K-grade canvas."""
from PIL import Image, ImageFilter
import os

BASE = "/home/z/my-project/public/images"
FILES = [
    "splash-woman.png",
    "welcome-family.png",
    "onboard-patient.png",
    "onboard-provider.png",
    "family-walk.png",
    "footer-family.png",
]

for name in FILES:
    p = os.path.join(BASE, name)
    img = Image.open(p).convert("RGB")
    w, h = img.size
    up = img.resize((w * 2, h * 2), Image.LANCZOS)
    up = up.filter(ImageFilter.UnsharpMask(radius=2.2, percent=68, threshold=2))
    up.save(p, "PNG", optimize=True)
    kb = os.path.getsize(p) // 1024
    print(f"{name}: {w}x{h} -> {w*2}x{h*2} ({kb} KB)")
