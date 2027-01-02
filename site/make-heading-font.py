# 官网标题用的宋体小子集：只留标题里出现的字，慢网不用先下 588 KB 的整套。
#   site-heading-<指纹>.woff2：首页、关于与四张静态页；meihua-heading-<指纹>.woff2：梅花页另外用到的字。
# 用法（先在 apps/mobile 跑过 npm run build:web；需 pip install fonttools brotli）：python site/make-heading-font.py
# 写进 site/public/fonts/，并把 site-shell.css 与静态页里的引用换成新文件名；换下来的旧文件它会列出来，自己删。
# 漏了的字会自动退回整套 wengua-serif-heading.woff2（只是多下载），改了标题重跑一次即可。
import glob, hashlib, html, json, os, re
from fontTools import subset
from fontTools.ttLib import TTFont

repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
at = lambda *p: os.path.join(repo, *p)
read = lambda p: open(p, encoding='utf-8').read()
web = lambda f: at('apps', 'mobile', 'dist-web', f)
statics = sorted(glob.glob(at('site', 'public', '*.html')))
HEAD = re.compile(r'<(h[1-4]|b|dt|summary|p class="(?:brief|sh-short)"|i class="(?:yi|mu)")(?=[\s>])[^>]*>(.*?)</(?:h[1-4]|b|dt|summary|p|i)>', re.S)

def heads(paths):
    text = ''.join(html.unescape(re.sub(r'<[^>]+>', '', m.group(2))) for p in paths for m in HEAD.finditer(re.sub(r'<(script|style)\b.*?</\1>', '', read(p), flags=re.S)))
    return {ord(c) for c in text if ord(c) != 0x2022 and ord(c) >= 32}

def make(name, chars):
    font = TTFont(at('apps', 'mobile', 'public', 'fonts', 'wengua-serif-heading.woff2'), recalcTimestamp=False)
    missing = chars - set(font.getBestCmap())
    opts = subset.Options(); opts.flavor = 'woff2'; opts.layout_features = []
    s = subset.Subsetter(opts); s.populate(unicodes=chars - missing); s.subset(font)
    folder = at('site', 'public', 'fonts'); os.makedirs(folder, exist_ok=True)
    font.flavor = 'woff2'; tmp = os.path.join(folder, name + '.tmp'); font.save(tmp)
    out = '%s-%s.woff2' % (name, hashlib.sha256(open(tmp, 'rb').read()).hexdigest()[:8])
    os.replace(tmp, os.path.join(folder, out))
    for p in [at('apps', 'mobile', 'src', 'site-shell.css')] + statics:
        old = read(p); new = re.sub(name + r'-\w+\.woff2', out, old)
        if new != old: open(p, 'w', encoding='utf-8', newline='').write(new)
    print(out, len(chars) - len(missing), '字', os.path.getsize(os.path.join(folder, out)) // 1024, 'KB；整套里也没有：', ' '.join('U+%04X' % c for c in sorted(missing)))
    stale = [f for f in os.listdir(folder) if f.startswith(name + '-') and f != out]
    if stale: print('  不再用的旧文件：', *stale)

company = heads([web('home.html'), web('about.html')] + statics) | set(range(32, 127))
make('site-heading', company)
cases = json.loads(read(at('apps', 'mobile', 'src', 'data', 'webCases.json')))['cases']
# 梅花页的标题、断语、卦名散在各种标签里，整页的字都收；「−」是问答展开的记号，写在样式里
page = html.unescape(re.sub(r'<(script|style)\b.*?</\1>|<[^>]+>', '', read(web('meihua.html')), flags=re.S))
meihua = {ord('−')} | {ord(c) for c in page if ord(c) > 0xa0 and c != '•'} | {ord(ch) for c in cases for k in ('question', 'ourTitle', 'ourVerdict', 'domain') for ch in str(c.get(k, ''))}
make('meihua-heading', meihua - company)
