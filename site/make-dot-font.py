# 用法（在 apps/mobile/public/fonts 下）：python3 ../../../../site/make-dot-font.py wengua-serif-heading.woff2 wengua-dot-heading.woff2 "WenguaDot Heading"；正文同理用 wengua-serif-body。
# 从 Noto Serif SC 子集（wengua-serif-*.woff2）抽出「•」U+2022：字宽 1000→460，字形左移 270 居中。OFL，改名 WenguaDot。
import sys
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
W, DX = 460, -270
src, out, name = sys.argv[1], sys.argv[2], sys.argv[3]
f = TTFont(src)
opts = subset.Options(); opts.flavor = 'woff2'; opts.name_IDs = ['*']; opts.layout_features = []; opts.notdef_outline = True
s = subset.Subsetter(opts); s.populate(unicodes=[0x2022]); s.subset(f)
g = f.getBestCmap()[0x2022]
gl = f['glyf'][g]; gl.coordinates.translate((DX, 0)); gl.recalcBounds(f['glyf'])
f['hmtx'][g] = (W, f['hmtx'][g][1] + DX)
for rec in f['name'].names:
    if rec.nameID in (1, 3, 4, 6, 16):
        rec.string = name if rec.nameID != 6 else name.replace(' ', '')
f.save(out)
t = TTFont(out); gs = t.getGlyphSet(); b = BoundsPen(gs); gs[g].draw(b); print(out, 'advance', t['hmtx'][g][0], 'ink', b.bounds)
