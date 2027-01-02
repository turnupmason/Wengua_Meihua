# 官网标点字：只有标点，自带收紧规则。两个标点挨着时（「》《」「）。」）收掉中间半格，单个的照占一格。
# Chrome 自己会收，iPhone 的 Safari 不会；放进字库里收，网页不用拆字、也不用脚本（第十七轮盲审 y22）。
# 来源：Windows 自带的 Noto Sans SC / Noto Serif SC 可变字体（OFL）。用法：python site/make-punct-font.py
import os
from fontTools import subset
from fontTools.feaLib.builder import addOpenTypeFeaturesFromString
from fontTools.ttLib import TTFont

CLOSE, OPEN = '、。，：；）」』】》〉', '（「『【《〈'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'public', 'fonts')
for src, name in (('NotoSansSC-VF.ttf', 'wengua-punct-sans'), ('NotoSerifSC-VF.ttf', 'wengua-punct-serif')):
    font = TTFont('C:/Windows/Fonts/' + src, recalcTimestamp=False)
    opts = subset.Options(); opts.layout_features = []; opts.name_IDs = [0, 1, 2, 13, 14]; opts.notdef_outline = True
    s = subset.Subsetter(opts); s.populate(text=CLOSE + OPEN + '\u2060' if 0x2060 in font.getBestCmap() else CLOSE + OPEN); s.subset(font)
    cmap = font.getBestCmap(); half = font['head'].unitsPerEm // 2
    g = lambda t: '[' + ' '.join(cmap[ord(c)] for c in t) + ']'
    for t in ('GPOS', 'GSUB', 'GDEF'):
        if t in font: del font[t]
    # 前一个收半格：后一个是任何标点都收；前括号后面只跟前括号才收
    rules = f'pos {g(CLOSE)} {g(CLOSE + OPEN)} -{half}; pos {g(OPEN)} {g(OPEN)} -{half};'
    addOpenTypeFeaturesFromString(font, f'languagesystem DFLT dflt; languagesystem hani dflt; languagesystem latn dflt; feature kern {{ {rules} }} kern;')
    font.flavor = 'woff2'; p = os.path.join(out, name + '.woff2'); font.save(p); print(name, os.path.getsize(p), 'B', 0x2060 in cmap)
