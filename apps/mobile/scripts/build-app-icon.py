"""
App icon and launch screen (2026-12-01): the Wengua Labs mark — 「问」 as 门 around 兑
(brand/README.md) — in 香槟金 on 玄墨绿. Same geometry as brand/scripts/build_brand.py and
src/ui/BrandMark.tsx. Writes:

- iOS AppIcon (1024, opaque, square: iOS rounds it) and the three launch images;
- public/icon.png (512) and public/icon.svg for the web app; ../../site/public/icon.png for wengualabs.com;
- Android launcher icons (legacy square, round, and the adaptive foreground on a 玄墨绿 background).

    python apps/mobile/scripts/build-app-icon.py
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT.parents[1] / 'site' / 'public'
LU = (32, 39, 36)          # #202724
LU_LIGHT = (40, 49, 45)    # centre of the ground
JIN = (198, 177, 139)      # #c6b18b
SS = 4                     # supersampling

# The mark on its 60 x 66 grid (x 20..80, y 18..84); 兑 from the top: broken, solid, solid.
RECTS = [(20, 18, 7, 66), (20, 18, 13, 7), (39, 18, 41, 7), (73, 18, 7, 66),
         (35, 38, 12, 6), (53, 38, 12, 6), (35, 51, 30, 6), (35, 64, 30, 6)]
BOX_X, BOX_Y, BOX_W, BOX_H = 20, 18, 60, 66


def ground(size: int) -> Image.Image:
    """玄墨绿 a shade lighter at the centre, as on the splash."""
    img = Image.new('RGB', (size, size), LU)
    glow = Image.radial_gradient('L').resize((size, size))
    light = Image.new('RGB', (size, size), LU_LIGHT)
    return Image.composite(img, light, glow)


def mark(draw: ImageDraw.ImageDraw, cx: float, cy: float, height: float):
    """The mark, centred on (cx, cy), `height` tall."""
    s = height / BOX_H
    x0, y0 = cx - BOX_W * s / 2, cy - height / 2
    for x, y, w, h in RECTS:
        draw.rectangle((x0 + (x - BOX_X) * s, y0 + (y - BOX_Y) * s, x0 + (x - BOX_X + w) * s - 1, y0 + (y - BOX_Y + h) * s - 1), fill=JIN + (255,))


def layer(size: int, height_share: float) -> Image.Image:
    big = size * SS
    out = Image.new('RGBA', (big, big), (0, 0, 0, 0))
    mark(ImageDraw.Draw(out), big / 2, big / 2, big * height_share)
    return out


def picture(size: int, height_share: float) -> Image.Image:
    big = size * SS
    out = Image.alpha_composite(ground(big).convert('RGBA'), layer(size, height_share)).convert('RGB')
    return out.resize((size, size), Image.LANCZOS)


def masked(img: Image.Image, shape: str) -> Image.Image:
    """Legacy Android launchers: a rounded square or a circle, transparent outside."""
    size = img.size[0]
    big = size * SS
    m = Image.new('L', (big, big), 0)
    d = ImageDraw.Draw(m)
    if shape == 'circle':
        d.ellipse((0, 0, big - 1, big - 1), fill=255)
    else:
        d.rounded_rectangle((0, 0, big - 1, big - 1), radius=big * 0.18, fill=255)
    out = img.convert('RGBA')
    out.putalpha(m.resize((size, size), Image.LANCZOS))
    return out


def web_svg() -> str:
    """public/icon.svg: the icon with rounded corners, for the browser tab."""
    n, h = 64, 36
    s = h / BOX_H
    x0, y0 = (n - BOX_W * s) / 2, (n - h) / 2
    rects = ''.join(f'<rect x="{x0 + (x - BOX_X) * s:.2f}" y="{y0 + (y - BOX_Y) * s:.2f}" width="{w * s:.2f}" height="{hh * s:.2f}"/>' for x, y, w, hh in RECTS)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {n} {n}"><rect width="{n}" height="{n}" rx="14" fill="#202724"/><g fill="#c6b18b">{rects}</g></svg>\n'


def main():
    icon = picture(1024, 0.56)
    icon.save(ROOT / 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png', optimize=True)
    icon.resize((512, 512), Image.LANCZOS).save(ROOT / 'public/icon.png', optimize=True)
    (ROOT / 'public/icon.svg').write_text(web_svg(), encoding='utf-8')
    if SITE.exists():
        icon.resize((512, 512), Image.LANCZOS).save(SITE / 'icon.png', optimize=True)
    # Launch: the mark small in the middle (the image is scaled to fill the screen's height).
    launch = picture(2732, 0.11)
    for name in ('splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'):
        launch.save(ROOT / 'ios/App/App/Assets.xcassets/Splash.imageset' / name, optimize=True)
    # Android: 48dp legacy icons and the 108dp adaptive foreground (mark inside the 66dp safe zone).
    res = ROOT / 'android/app/src/main/res'
    for folder, px in (('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)):
        base = picture(px * 2, 0.56).resize((px, px), Image.LANCZOS)
        masked(base, 'square').save(res / f'mipmap-{folder}/ic_launcher.png', optimize=True)
        masked(base, 'circle').save(res / f'mipmap-{folder}/ic_launcher_round.png', optimize=True)
        fg = px * 108 // 48
        layer(fg, 0.375).resize((fg, fg), Image.LANCZOS).save(res / f'mipmap-{folder}/ic_launcher_foreground.png', optimize=True)
    bg = res / 'values/ic_launcher_background.xml'
    bg.write_text('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#202724</color>\n</resources>\n', encoding='utf-8')
    print('icon, launch images, web and Android icons written')


if __name__ == '__main__':
    main()
