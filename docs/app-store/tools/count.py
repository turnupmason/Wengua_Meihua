"""Character counts for docs/app-store/LISTING.md, as App Store Connect counts them (one per character).
Run: python3 docs/app-store/tools/count.py [--fix]   (--fix rewrites the「（n / max）」in each heading)."""
import re, sys, pathlib
p = pathlib.Path(__file__).resolve().parents[1] / 'LISTING.md'
text = p.read_text(encoding='utf8')
pat = re.compile(r'^(### [^\n（]+)（(?:约 )?[\d,]+ / ([\d,]+)）([^\n]*)\n(.*?)```\n(.*?)\n```', re.S | re.M)
bad = 0
def fix(m):
    global bad
    head, mx, rest, between, body = m.groups()
    n, limit = len(body), int(mx.replace(',', ''))
    flag = 'OK ' if n <= limit else 'OVER'
    if n > limit: bad += 1
    if 'Keywords' in head or '关键词' in head:
        words = body.split(',')
        if any(w != w.strip() for w in words): flag += ' (spaces around commas)'
    print(f'{flag} {head[4:]:<40} {n:>5} / {limit}')
    return f'{head}（{n:,} / {mx}）{rest}\n{between}```\n{body}\n```'
new = pat.sub(fix, text)
if '--fix' in sys.argv: p.write_text(new, encoding='utf8')
sys.exit(1 if bad else 0)
