#!/usr/bin/env python3
"""Generate public/og.png — 1200x630 Open Graph card for MediSave (brandable placeholder)."""
from PIL import Image, ImageDraw, ImageFont

W, H = 1200, 630
TEAL = (13, 138, 148)
NAVY = (22, 50, 74)
PALE = (233, 244, 245)

img = Image.new("RGB", (W, H), (255, 255, 255))
d = ImageDraw.Draw(img)

# Left accent band + soft pale-teal panel
d.rectangle([0, 0, 18, H], fill=TEAL)
d.rectangle([W - 380, 0, W, H], fill=PALE)

def font(size, bold=True):
    for p in [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]:
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            continue
    return ImageFont.load_default()

f_title = font(84)
f_sub = font(38)
f_body = font(30)
f_tag = font(26)

# Title
d.text((80, 150), "MediSave", font=f_title, fill=NAVY)
d.text((82, 262), "Healthcare savings, made simple", font=f_sub, fill=TEAL)

# Bullets
bullets = [
    "Verified clinics, labs & pharmacies",
    "Book in minutes — genuine discounts",
    "Pay online or pay at the agency",
]
y = 380
for b in bullets:
    d.ellipse([84, y + 10, 100, y + 26], fill=TEAL)
    d.text((120, y), b, font=f_body, fill=NAVY)
    y += 58

# Tag chip
d.rounded_rectangle([80, 520, 560, 566], radius=23, fill=PALE, outline=TEAL, width=2)
d.text((104, 530), "Pay online  ·  Pay at agency  ·  Cancel anytime", font=f_tag, fill=NAVY)

# Heart mark on the right panel
cx, cy, r = W - 190, 240, 110
d.ellipse([cx - r - 40, cy - r - 40, cx + r + 40, cy + r + 40], fill=(255, 255, 255))
d.polygon([(cx, cy + r * 0.75), (cx - r, cy - r * 0.25), (cx - r * 0.55, cy - r * 0.8),
           (cx, cy - r * 0.25), (cx + r * 0.55, cy - r * 0.8), (cx + r, cy - r * 0.25)], fill=TEAL)
d.text((cx - 118, cy + 165), "Verified healthcare partners", font=f_tag, fill=(90, 110, 125))

img.save("/home/z/my-project/public/og.png", "PNG")
print("saved /home/z/my-project/public/og.png", img.size)
