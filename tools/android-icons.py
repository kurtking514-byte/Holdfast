# Makes the Android launcher icons and splash screens from the game's pixel-art icon
# (public/icons/icon-512.png, which is 32x32 pixels scaled up 16 times).
# Run from the project folder: python tools/android-icons.py
from PIL import Image
import glob, os

BG = (26, 28, 24)
RES = 'android/app/src/main/res'
art = Image.open('public/icons/icon-512.png').convert('RGB').resize((32, 32), Image.NEAREST)

def scaled(px):
    """The art at a whole-number scale no bigger than px."""
    k = max(1, px // 32)
    return art.resize((32 * k, 32 * k), Image.NEAREST)

for dpi, legacy, fg in [('mdpi', 48, 108), ('hdpi', 72, 162), ('xhdpi', 96, 216), ('xxhdpi', 144, 324), ('xxxhdpi', 192, 432)]:
    d = f'{RES}/mipmap-{dpi}'
    os.makedirs(d, exist_ok=True)
    # Old-style icons: the art filling the square (and the round one, which Android crops)
    for name in ('ic_launcher.png', 'ic_launcher_round.png'):
        im = Image.new('RGB', (legacy, legacy), BG)
        a = scaled(legacy)
        im.paste(a, ((legacy - a.width) // 2, (legacy - a.height) // 2))
        im.save(f'{d}/{name}')
    # Adaptive icon foreground: the art inside the middle two thirds, which no phone crops
    im = Image.new('RGBA', (fg, fg), BG + (255,))
    a = scaled(fg * 2 // 3)
    im.paste(a, ((fg - a.width) // 2, (fg - a.height) // 2))
    im.save(f'{d}/ic_launcher_foreground.png')

# Splash screens: dark, with the icon small in the middle
for path in glob.glob(f'{RES}/drawable*/splash.png'):
    w, h = Image.open(path).size
    im = Image.new('RGB', (w, h), BG)
    a = scaled(min(w, h) // 4)
    im.paste(a, ((w - a.width) // 2, (h - a.height) // 2))
    im.save(path)

with open(f'{RES}/values/ic_launcher_background.xml', 'w', newline='\n') as f:
    f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#1A1C18</color>\n</resources>\n')
print('ok')
