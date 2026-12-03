"""
Wengua Labs brand files (2026-12-01, the user chose D · 问象 with 兑 ☱ inside).

The mark is 「问」 drawn as 门 around the trigram 兑 (《说卦》「兑为口」: 门 + 口 = 问). Text is outlined
from the app's Noto Serif SC subsets (SIL OFL), so the SVGs need no fonts installed.

    python brand/scripts/build_brand.py      # writes brand/svg/*.svg
    node brand/scripts/render_brand.mjs      # writes brand/png/*.png and brand/app-icon/*.png
"""
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'brand' / 'svg'
FONTS = ROOT / 'apps' / 'mobile' / 'public' / 'fonts'

GOLD = '#c6b18b'    # 香槟金
INK = '#202724'     # 玄墨绿
INK_LIGHT = '#28312d'
CREAM = '#f3ecdd'
MUTED_ON_DARK = '#8f8672'
MUTED_ON_LIGHT = '#6f695c'

# The mark on a 60 x 66 grid (x 20..80, y 18..84 of the 100-unit drawing board).
MARK_BOX = (20, 18, 60, 66)
DUI = '011'  # 兑 ☱, lines from the top: broken, solid, solid


def mark_shapes(color: str, dx: float = 0, dy: float = 0, s: float = 1) -> str:
    def r(x, y, w, h):
        return f'<rect x="{dx + x * s:.3f}" y="{dy + y * s:.3f}" width="{w * s:.3f}" height="{h * s:.3f}"/>'

    w = 7
    parts = [r(20, 18, w, 66), r(20, 18, 13, w), r(39, 18, 41, w), r(73, 18, w, 66)]
    for bit, y in zip(DUI, (38, 51, 64)):
        if bit == '1':
            parts.append(r(35, y, 30, 6))
        else:
            parts += [r(35, y, 12, 6), r(53, y, 12, 6)]
    return f'<g fill="{color}">{"".join(parts)}</g>'


class Face:
    def __init__(self, file: str, folder: Path = FONTS):
        self.font = TTFont(folder / file)
        self.cmap = self.font.getBestCmap()
        self.glyphs = self.font.getGlyphSet()
        self.upm = self.font['head'].unitsPerEm
        self.hmtx = self.font['hmtx']

    def text(self, s: str, size: float, x: float, baseline: float, tracking: float = 0) -> tuple[str, float]:
        """Outlined path for s; tracking in em. Returns (svg path element body, advance width)."""
        k = size / self.upm
        pen = SVGPathPen(self.glyphs)
        cx = 0.0
        for i, ch in enumerate(s):
            name = self.cmap[ord(ch)]
            tp = TransformPen(pen, (k, 0, 0, -k, x + cx, baseline))
            self.glyphs[name].draw(tp)
            cx += self.hmtx[name][0] * k + (tracking * size if i < len(s) - 1 else 0)
        return pen.getCommands(), cx


HEAD = Face('wengua-serif-heading.woff2')
# 问卦 App lockup: Noto Serif SC Bold, subset to the two characters (brand/fonts, SIL OFL).
BOLD = Face('noto-serif-sc-bold-wengua.woff2', ROOT / 'brand' / 'fonts')
BODY = Face('wengua-serif-body.woff2')


def svg(w: float, h: float, body: str, bg: str | None = None) -> str:
    back = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.2f} {h:.2f}" width="{w:.0f}" height="{h:.0f}">{back}{body}</svg>\n'


def write(name: str, content: str):
    (OUT / name).write_text(content, encoding='utf-8')


def mark_file(color: str) -> str:
    x, y, w, h = MARK_BOX
    return svg(w, h, mark_shapes(color, -x, -y))


def words(color: str, muted: str, x: float, top: float, align: str = 'left', width: float = 0):
    """问卦 / WENGUA LABS / 易学 · 术数. Returns (svg body, block width, block height)."""
    lines = [
        (HEAD, '问卦', 64, 0.14, color, 0),
        (BODY, 'WENGUA LABS', 19, 0.34, color, 30),
        (BODY, '易学 · 术数', 17, 0.32, muted, 22),
    ]
    out, y, widths = [], top, []
    for face, s, size, tr, col, gap in lines:
        _, adv = face.text(s, size, 0, 0, tr)
        widths.append(adv)
    block_w = max(widths)
    for (face, s, size, tr, col, gap), adv in zip(lines, widths):
        y += gap + size * 0.88
        lx = x if align == 'left' else x + (width - adv) / 2
        d, _ = face.text(s, size, lx, y, tr)
        out.append(f'<path fill="{col}" d="{d}"/>')
    return ''.join(out), block_w, y - top + 6


def horizontal(color: str, muted: str) -> str:
    mh = 132  # mark height
    s = mh / MARK_BOX[3]
    mw = MARK_BOX[2] * s
    pad = 8
    body_mark = mark_shapes(color, pad - MARK_BOX[0] * s, pad - MARK_BOX[1] * s, s)
    rule_x = pad + mw + 40
    text, tw, th = words(color, muted, rule_x + 40, 0)
    total_h = mh + 2 * pad
    # centre the text block on the mark
    ty = pad + (mh - th) / 2
    text, tw, th = words(color, muted, rule_x + 40, ty)
    rule = f'<rect x="{rule_x:.2f}" y="{pad + 6:.2f}" width="1.6" height="{mh - 12:.2f}" fill="{color}" opacity=".5"/>'
    return svg(rule_x + 40 + tw + pad, total_h, body_mark + rule + text)


def vertical(color: str, muted: str) -> str:
    mh = 150
    s = mh / MARK_BOX[3]
    mw = MARK_BOX[2] * s
    _, tw, th = words(color, muted, 0, 0)
    width = max(mw, tw) + 16
    body_mark = mark_shapes(color, (width - mw) / 2 - MARK_BOX[0] * s, 8 - MARK_BOX[1] * s, s)
    text, _, th = words(color, muted, 0, 8 + mh + 30, 'center', width)
    return svg(width, 8 + mh + 30 + th + 8, body_mark + text)


def app_lockup(color: str) -> str:
    """问卦 App's own horizontal logo: the mark and 「问卦」 only, for small places (checkout, page headers).

    The two characters are Bold so their stems weigh about the same as the mark's bars; their ink is 56% of
    the mark's height, centred on it, 32% of the mark's height away from it, tracked 16% of their height.
    """
    mh = 132
    s = mh / MARK_BOX[3]
    mw = MARK_BOX[2] * s
    pad = 8
    body_mark = mark_shapes(color, pad - MARK_BOX[0] * s, pad - MARK_BOX[1] * s, s)
    ink_h = mh * 0.56
    boxes = []
    for ch in '问卦':
        bp = BoundsPen(BOLD.glyphs)
        BOLD.glyphs[BOLD.cmap[ord(ch)]].draw(bp)
        boxes.append(bp.bounds)
    k = ink_h / max(b[3] - b[1] for b in boxes)
    x = pad + mw + mh * 0.32
    paths = []
    for ch, (x0, y0, x1, y1) in zip('问卦', boxes):
        top = pad + (mh - (y1 - y0) * k) / 2
        pen = SVGPathPen(BOLD.glyphs)
        BOLD.glyphs[BOLD.cmap[ord(ch)]].draw(TransformPen(pen, (k, 0, 0, -k, x - x0 * k, top + y1 * k)))
        paths.append(pen.getCommands())
        x += (x1 - x0) * k + ink_h * 0.16
    x -= ink_h * 0.16
    return svg(x + pad, mh + 2 * pad, body_mark + f'<path fill="{color}" d="{" ".join(paths)}"/>')


def app_icon() -> str:
    """Square 1024, opaque (iOS rounds the corners itself)."""
    n = 1024
    mh = n * 0.56  # 2026-12-03: up from 0.50 so the mark holds its own beside other home-screen icons
    s = mh / MARK_BOX[3]
    mw = MARK_BOX[2] * s
    grad = (f'<defs><radialGradient id="g" cx="50%" cy="46%" r="70%"><stop offset="0" stop-color="{INK_LIGHT}"/>'
            f'<stop offset=".7" stop-color="{INK}"/></radialGradient></defs><rect width="{n}" height="{n}" fill="url(#g)"/>')
    body = mark_shapes(GOLD, (n - mw) / 2 - MARK_BOX[0] * s, (n - mh) / 2 - MARK_BOX[1] * s, s)
    return svg(n, n, grad + body)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for name, col in [('gold', GOLD), ('ink', INK), ('cream', CREAM), ('black', '#000000'), ('white', '#ffffff')]:
        write(f'wengua-mark-{name}.svg', mark_file(col))
    write('wengua-logo-horizontal-on-dark.svg', horizontal(GOLD, MUTED_ON_DARK))
    write('wengua-logo-horizontal-on-light.svg', horizontal(INK, MUTED_ON_LIGHT))
    write('wengua-logo-vertical-on-dark.svg', vertical(GOLD, MUTED_ON_DARK))
    write('wengua-logo-vertical-on-light.svg', vertical(INK, MUTED_ON_LIGHT))
    write('wengua-logo-app-on-light.svg', app_lockup(INK))
    write('wengua-logo-app-on-dark.svg', app_lockup(GOLD))
    write('wengua-app-icon-1024.svg', app_icon())
    print('\n'.join(sorted(p.name for p in OUT.glob('*.svg'))))


if __name__ == '__main__':
    main()
