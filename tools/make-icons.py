# Draws the BIG TEN home screen icon: a blue tile with a faint number grid,
# a big white 10 and a small BIG label.
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
B = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
R = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
def icon(size, pad=0.0):
    S = 1024
    im = Image.new('RGB', (S, S))
    top, bot = (92, 170, 248), (24, 92, 190)
    d = ImageDraw.Draw(im)
    for y in range(S):
        t = y / S
        d.line([(0, y), (S, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    # faint grid of numbers
    g = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(g)
    f = ImageFont.truetype(R, 74)
    step = S / 9
    digits = '374618293825167439561892734'
    k = 0
    for r in range(9):
        for c in range(9):
            gd.text((c * step + step / 2, r * step + step / 2), digits[k % len(digits)], font=f, fill=(255, 255, 255, 40), anchor='mm')
            k += 1
    for i in range(1, 9):
        gd.line([(i * step, 0), (i * step, S)], fill=(255, 255, 255, 22), width=3)
        gd.line([(0, i * step), (S, i * step)], fill=(255, 255, 255, 22), width=3)
    im = Image.alpha_composite(im.convert('RGBA'), g)
    # glow behind the 10
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse([200, 260, 824, 860], fill=(255, 255, 255, 70))
    im = Image.alpha_composite(im, glow.filter(ImageFilter.GaussianBlur(90)))
    # shadow + text
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    big = ImageFont.truetype(B, 470)
    sd.text((S / 2 + 10, S / 2 + 90), '10', font=big, fill=(10, 40, 100, 120), anchor='mm')
    im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(18)))
    d = ImageDraw.Draw(im)
    d.text((S / 2, S / 2 + 70), '10', font=big, fill=(255, 255, 255, 255), anchor='mm')
    lab = ImageFont.truetype(B, 132)
    d.rounded_rectangle([302, 120, 722, 290], radius=60, fill=(255, 255, 255, 255))
    d.text((S / 2, 207), 'BIG', font=lab, fill=(31, 104, 196, 255), anchor='mm')
    # two matched-pair dots
    im = im.convert('RGB')
    if pad:
        bg = Image.new('RGB', (S, S), bot)
        inner = int(S * (1 - pad * 2))
        bg.paste(im.resize((inner, inner), Image.LANCZOS), ((S - inner) // 2,) * 2)
        im = bg
    return im.resize((size, size), Image.LANCZOS)
out = sys.argv[1]
icon(180).save(out + '/apple-touch-icon.png')
icon(192).save(out + '/icon-192.png')
icon(512).save(out + '/icon-512.png')
icon(512, pad=0.1).save(out + '/icon-maskable-512.png')
