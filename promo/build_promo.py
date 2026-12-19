"""Build RozgarBoard promotional video: intro card + site demo + outro card."""
import subprocess, sys, os
from PIL import Image, ImageDraw, ImageFont

FFMPEG = r"C:\Users\thepr\AppData\Roaming\Python\Python314\site-packages\static_ffmpeg\bin\win32\ffmpeg.EXE"
DEMO = r"C:\Users\thepr\AppData\Local\Temp\rozgarboard-demo3.mkv"
OUTDIR = os.path.dirname(os.path.abspath(__file__))
INTRO = os.path.join(OUTDIR, "intro.png")
OUTRO = os.path.join(OUTDIR, "outro.png")
FINAL = os.path.join(OUTDIR, "rozgarboard-promo.mp4")

W, H = 1920, 1080
PAPER = (247, 245, 240)   # #f7f5f0
INK = (20, 18, 16)        # #141210
SAFFRON = (240, 120, 24)  # #f07818
GREEN = (26, 122, 74)     # #1a7a4a
LINE = (201, 194, 179)    # #c9c2b3

FONT_DIR = r"C:\Windows\Fonts"
def font(size, bold=True):
    name = "arialbd.ttf" if bold else "arial.ttf"
    p = os.path.join(FONT_DIR, name)
    if not os.path.exists(p):
        p = os.path.join(FONT_DIR, "segoeuib.ttf" if bold else "segoeui.ttf")
    return ImageFont.truetype(p, size)

def chip(draw, cx, cy, w, h, text, fcolor, tcolor):
    draw.rounded_rectangle([cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2],
                           radius=h // 2, fill=fcolor)
    f = font(30)
    tw = draw.textlength(text, font=f)
    draw.text((cx - tw / 2, cy - 18), text, font=f, fill=tcolor)

def center(draw, y, text, f, color):
    w = draw.textlength(text, font=f)
    draw.text(((W - w) / 2, y), text, font=f, fill=color)
    return w

# ---------------- Intro card ----------------
img = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(img)
# top saffron bar
d.rectangle([0, 0, W, 14], fill=SAFFRON)
# logo mark: saffron rounded square + ink check/arrow
d.rounded_rectangle([W // 2 - 110, 150, W // 2 + 110, 370], radius=36, fill=SAFFRON)
f_big = font(120)
d.text((W // 2 - 82, 175), "\u2713", font=f_big, fill=PAPER)  # check mark
center(d, 430, "RozgarBoard", font(110), INK)
center(d, 565, "Government Jobs, Without the Noise", font(52), INK)
d.rectangle([W // 2 - 260, 660, W // 2 + 260, 668], fill=SAFFRON)
# feature chips
chips = [("Latest Jobs", INK, PAPER), ("Admit Cards", INK, PAPER), ("Eligibility Checker", INK, PAPER),
         ("AI Roadmap", INK, PAPER), ("Photo Resizer", INK, PAPER)]
gap, cy = 200, 800
total = sum(d.textlength(c[0], font=font(30)) + 70 for c in chips) + (len(chips) - 1) * gap
x = (W - total) / 2
for text, fc, tc in chips:
    w = d.textlength(text, font=font(30)) + 70
    chip(d, x + w / 2, cy, w, 60, text, fc, tc)
    x += w + gap
center(d, 950, "rozgarboard.in  \u00b7  100% FREE  \u00b7  Updated Daily", font(40), GREEN)
img.save(INTRO)

# ---------------- Outro card ----------------
img = Image.new("RGB", (W, H), PAPER)
d = ImageDraw.Draw(img)
d.rectangle([0, 0, W, 14], fill=SAFFRON)
d.rounded_rectangle([W // 2 - 110, 130, W // 2 + 110, 350], radius=36, fill=SAFFRON)
d.text((W // 2 - 82, 155), "\u2713", font=font(120), fill=PAPER)
center(d, 400, "RozgarBoard", font(96), INK)
# big URL
center(d, 540, "rozgarboard.in", font(120), SAFFRON)
center(d, 700, "89+ Live Govt Jobs  \u00b7  Official PDFs  \u00b7  Free Alerts", font(48), INK)
# CTA button
d.rounded_rectangle([W // 2 - 300, 800, W // 2 + 300, 900], radius=50, fill=GREEN)
center(d, 818, "START NOW \u2014 IT'S FREE", font(48), PAPER)
center(d, 965, "Follow this page for daily Sarkari Naukri updates  \u00b7  t.me/+7BlJ9BrUVYo2ZTQ1", font(34), INK)
img.save(OUTRO)
print("cards saved")

# ---------------- Assemble ----------------
def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print("CMD FAILED:", " ".join(cmd[:6]), "\n", r.stderr[-2000:])
        sys.exit(1)
    return r.stdout

import re
r = subprocess.run([FFMPEG, "-i", DEMO], capture_output=True, text=True)
m = re.search(r"Duration: (\d+):(\d+):([\d.]+)", r.stderr)
dur = int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))
print(f"demo duration: {dur:.2f}s")

demo_norm = os.path.join(OUTDIR, "demo_norm.mp4")
intro_v = os.path.join(OUTDIR, "intro_v.mp4")
outro_v = os.path.join(OUTDIR, "outro_v.mp4")

# 1. Normalize demo: 30fps CFR, scale + cream padding to 1920x1080
run([FFMPEG, "-y", "-i", DEMO,
     "-vf", "fps=30,scale=1920:-2,pad=1920:1080:0:(1080-ih)/2:color=0xf7f5f0,setsar=1",
     "-c:v", "libx264", "-preset", "medium", "-crf", "21",
     "-pix_fmt", "yuv420p", "-an", demo_norm])

# 2. Cards to 3s / 4s 30fps clips
run([FFMPEG, "-y", "-loop", "1", "-t", "3", "-i", INTRO,
     "-vf", "scale=1920:1080,fps=30,setsar=1",
     "-c:v", "libx264", "-preset", "medium", "-crf", "21",
     "-pix_fmt", "yuv420p", "-an", intro_v])
run([FFMPEG, "-y", "-loop", "1", "-t", "4", "-i", OUTRO,
     "-vf", "scale=1920:1080,fps=30,setsar=1",
     "-c:v", "libx264", "-preset", "medium", "-crf", "21",
     "-pix_fmt", "yuv420p", "-an", outro_v])

# 3. Lossless concat
list_file = os.path.join(OUTDIR, "concat.txt")
with open(list_file, "w") as f:
    for p in (intro_v, demo_norm, outro_v):
        f.write(f"file '{p.replace(os.sep, '/')}'\n")
run([FFMPEG, "-y", "-f", "concat", "-safe", "0", "-i", list_file,
     "-c", "copy", "-movflags", "+faststart", FINAL])
print("FINAL:", FINAL, os.path.getsize(FINAL), "bytes")
