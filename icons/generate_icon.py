"""Generate KatBridge icons (gradient rounded square, white K, heart badge).
Run in CI so binary icons need not be committed. Output: src-tauri/icons/"""
import os
from PIL import Image, ImageDraw, ImageFont

S = 512
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
# diagonal gradient emerald -> teal -> blue -> violet
stops = [(16, 185, 129), (20, 184, 166), (59, 130, 246), (139, 92, 246)]
grad = Image.new("RGB", (S, S))
px = grad.load()
for y in range(S):
    for x in range(S):
        t = (x + y) / (2 * S) * (len(stops) - 1)
        i = min(int(t), len(stops) - 2)
        f = t - i
        px[x, y] = tuple(int(stops[i][c] + (stops[i + 1][c] - stops[i][c]) * f) for c in range(3))
mask = Image.new("L", (S, S), 0)
ImageDraw.Draw(mask).rounded_rectangle([8, 8, S - 8, S - 8], radius=112, fill=255)
img.paste(grad, (0, 0), mask)
d = ImageDraw.Draw(img)
try:
    font = ImageFont.truetype("arialbd.ttf", 300)
except Exception:
    font = ImageFont.load_default()
d.text((S / 2, S / 2 - 14), "K", font=font, fill="white", anchor="mm")
# heart badge
cx, cy, r = S - 108, S - 108, 62
d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(244, 114, 182, 255))
try:
    hf = ImageFont.truetype("arial.ttf", 74)
except Exception:
    hf = font
d.text((cx, cy - 4), "♥", font=hf, fill="white", anchor="mm")

out = os.path.join(os.path.dirname(__file__), "..", "src-tauri", "icons")
os.makedirs(out, exist_ok=True)
img.save(os.path.join(out, "icon.png"))
for size, name in [(32, "32x32.png"), (128, "128x128.png"), (256, "128x128@2x.png")]:
    img.resize((size, size)).save(os.path.join(out, name))
img.save(os.path.join(out, "icon.ico"),
         sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print("icons generated in", out)
