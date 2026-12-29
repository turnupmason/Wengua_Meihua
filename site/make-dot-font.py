# 用法（在 apps/mobile/public/fonts 下）：python3 ../../../../site/make-dot-font.py wengua-serif-heading.woff2 wengua-dot-heading.woff2 "WenguaDot Heading"；正文同理用 wengua-serif-body。
# 从 Noto Serif SC 子集（wengua-serif-*.woff2）抽出「•」U+2022：直径 260、字宽 500，和黄历 App 顶栏、介绍页一样大。OFL，改名 WenguaDot。
import sys
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.pens.boundsPen import BoundsPen
SIZE, W = 260, 500
src, out, name = sys.argv[1], sys.argv[2], sys.argv[3]
f = TTFont(src)
opts = subset.Options(); opts.flavor = 'woff2'; opts.name_IDs = ['*']; opts.layout_features = []; opts.notdef_outline = True
s = subset.Subsetter(opts); s.populate(unicodes=[0x2022]); s.subset(f)
g = f.getBestCmap()[0x2022]
gl = f['glyf'][g]; k, cx, cy = SIZE / (gl.xMax - gl.xMin), (gl.xMin + gl.xMax) / 2, (gl.yMin + gl.yMax) / 2
gl.coordinates.translate((-cx, -cy)); gl.coordinates.scale((k, k)); gl.coordinates.translate((W / 2, cy)); gl.coordinates.toInt(); gl.recalcBounds(f['glyf'])
f['hmtx'][g] = (W, gl.xMin)
for rec in f['name'].names:
    if rec.nameID in (1, 3, 4, 6, 16):
        rec.string = name if rec.nameID != 6 else name.replace(' ', '')
f.save(out)
t = TTFont(out); gs = t.getGlyphSet(); b = BoundsPen(gs); gs[g].draw(b); print(out, 'advance', t['hmtx'][g][0], 'ink', b.bounds)
