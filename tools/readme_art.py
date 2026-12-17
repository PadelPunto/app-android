# Draws the pictures for the GitHub README: the banner (also the repo's social preview) with the
# tablet and the Padel Punto watch in front of it, and each tablet screen in a tablet frame.
# The bare screens in docs/images/screenshots are real screenshots of the Galaxy Tab A7
# (adb exec-out screencap -p), 2000×1200; banner.png is the same page (arena.html?lang=en) taken in
# Chromium at that size, text 10 % larger as on that tablet. The logo, the court lines, the fonts and the watch
# picture come from the Padel Punto repository next to this one (../Uhr), so
# both READMEs look alike.
# Usage: python3 tools/readme_art.py   (writes docs/images/banner.png and docs/images/tablet/*.png)
#
# (editor check: Pillow has no exact types, and some imports come from the repos next to this one)
# pyright: standard, reportArgumentType=false, reportAttributeAccessIssue=false, reportMissingImports=false, reportCallIssue=false, reportIndexIssue=false, reportOperatorIssue=false

import os
import sys

from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
PP = os.path.normpath(os.path.join(ROOT, '..', 'Uhr'))
sys.path.insert(0, os.path.join(PP, 'tools'))
from logo import logo
from readme_art import BALL, BG, MUTED, WHITE, court, font, place

IMAGES = os.path.join(ROOT, 'docs', 'images')
SHOTS = os.path.join(IMAGES, 'screenshots')
WATCH = os.path.join(PP, 'docs', 'images', 'watch', 'match.png')
BEZEL, EDGE = (24, 27, 31), (58, 63, 70)


def tablet(name, width):
    """A screenshot in a dark tablet frame with rounded corners and a front camera dot."""
    shot = Image.open(os.path.join(SHOTS, name + '.png')).convert('RGBA')
    sw = width - 2 * round(width * 0.035)
    sh = round(shot.height * sw / shot.width)
    shot = shot.resize((sw, sh), Image.LANCZOS)
    b = (width - sw) // 2
    W, H = width, sh + 2 * b
    S = 3  # supersampling for smooth corners
    frame = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(frame)
    d.rounded_rectangle([0, 0, W * S - 1, H * S - 1], radius=b * 2 * S, fill=BEZEL, outline=EDGE, width=2 * S)
    cam = b * S // 2
    d.ellipse([W * S // 2 - cam // 3, cam - cam // 3, W * S // 2 + cam // 3, cam + cam // 3], fill=(40, 44, 50))
    frame = frame.resize((W, H), Image.LANCZOS)
    mask = Image.new('L', (sw * S, sh * S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, sw * S - 1, sh * S - 1], radius=b * S // 2, fill=255)
    frame.paste(shot, (b, b), mask.resize((sw, sh), Image.LANCZOS))
    return frame


def signal(img, x, y, color=BALL):
    """Three Bluetooth arcs going up-right from (x, y): the score on its way to the tablet."""
    S = 4
    layer = Image.new('RGBA', (img.width * S, img.height * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    for i, r in enumerate((22, 40, 58)):
        a = 255 - i * 60
        box = [(x - r) * S, (y - r) * S, (x + r) * S, (y + r) * S]
        d.arc(box, 250, 340, fill=color[:3] + (a,), width=6 * S)
    img.alpha_composite(layer.resize(img.size, Image.LANCZOS))


def banner():
    W, H = 1280, 640
    img = Image.new('RGBA', (W, H), BG + (255,))
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse([600, -60, 1340, 640], fill=(32, 78, 140, 150))
    gd.ellipse([-260, 420, 420, 900], fill=(212, 245, 60, 40))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(120)))
    c = court(W, H)
    img.alpha_composite(c, (560, (H - c.height) // 2 + 10))

    d = ImageDraw.Draw(img)
    x = 84
    img.alpha_composite(logo(120), (x - 10, 44))
    d.text((x, 176), 'Padel Punto', font=font(80), fill=WHITE)
    d.text((x, 268), 'Panel', font=font(80), fill=BALL)
    d.text((x, 376), 'Your watch keeps the score,', font=font(36, 'Medium'), fill=WHITE)
    d.text((x, 420), 'the tablet shows it big.', font=font(36, 'Medium'), fill=WHITE)
    d.text((x, 484), 'Live scoreboard for Padel Punto', font=font(22, 'Regular'), fill=MUTED)
    f = font(19, 'Medium')
    rows = (('Live over Bluetooth', 'No phone, no internet'),
            ('Two designs', 'Pairs in seconds', 'Free & open source'))
    for row, ts in enumerate(rows):
        px, py = x, 524 + row * 44
        for t in ts:
            tw = d.textlength(t, font=f)
            d.rounded_rectangle([px, py, px + tw + 28, py + 34], radius=17, fill=(35, 39, 44), outline=(52, 57, 63), width=2)
            d.text((px + 14, py + 17), t, font=f, fill=WHITE, anchor='lm')
            px += tw + 40

    # the same match on both: the watch's README picture and the tablet with that score
    place(img, tablet('banner', 560), 690, 96, angle=-4)
    w = Image.open(WATCH).convert('RGBA')
    w = w.resize((round(w.width * 0.47), round(w.height * 0.47)), Image.LANCZOS)
    place(img, w, 640, 336, angle=7)
    signal(img, 876, 368)
    return img.convert('RGB')


def main():
    os.makedirs(os.path.join(IMAGES, 'tablet'), exist_ok=True)
    banner().save(os.path.join(IMAGES, 'banner.png'), optimize=True)
    print(os.path.join(IMAGES, 'banner.png'))
    for name in ('arena', 'court', 'home', 'check'):
        out = os.path.join(IMAGES, 'tablet', name + '.png')
        tablet(name, 1000).save(out, optimize=True)
        print(out)


if __name__ == '__main__':
    main()
