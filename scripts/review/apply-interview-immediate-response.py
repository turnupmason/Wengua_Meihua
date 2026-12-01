"""
面试逐月稿 · 即应订正落地（2026-12-01，docs/review/INTERVIEW_IMMEDIATE_RESPONSE_20261201.md）。

读一卦的新稿（--draft path/to/hex-NNN.py，定义 LINE、GROUPS、ARTICLES），把该卦这一爻十二个月的逐月稿换成新稿：
- 原稿全文存到 sources/editorial/interview-pass/monthly-immediate-response-replaced/hex-NNN.json；
- 每篇加 decisionCorrection，绑定原结论、原判断、原取期与新的三项；
- 更新该卦核读回执的源文件哈希，并在 immediateResponseRevision 记新写篇目与读回人。
不生成正文；正文只来自 --draft 文件。之后须跑 check-interview-monthly 与 build-interview-monthly。

    python3 scripts/review/apply-interview-immediate-response.py --hex 33 --draft <path> --editor "<name>"
"""
import argparse, hashlib, importlib.util, json, sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'sources/editorial/interview-pass/monthly'
BASE = ROOT / 'sources/editorial/interview-pass'
RECEIPTS = ROOT / 'sources/editorial/interview-pass/reviews-monthly'
ARCHIVE = ROOT / 'sources/editorial/interview-pass/monthly-immediate-response-replaced'
MONTHS = '寅卯辰巳午未申酉戌亥子丑'
QI = {'寅':'spring-wood','卯':'spring-wood','辰':'seasonal-earth','巳':'summer-fire','午':'summer-fire','未':'seasonal-earth','申':'autumn-metal','酉':'autumn-metal','戌':'seasonal-earth','亥':'winter-water','子':'winter-water','丑':'seasonal-earth'}
RULE_QUOTE = {'title': '体用互变之诀', 'quote': '大凡占卜，以体为其主，互用变皆为应。卦用最紧，互次之，变卦又次之。故曰用为占之即应，互为中间之应，变为事占之终应。'}
EVIDENCE = [
    {'path': 'sources/original/meihua-volumes-1-3.txt', 'scope': '第 796 行《体用互变之诀》：卦用最紧，用为占之即应，变为事占之终应'},
    {'path': 'docs/review/INTERVIEW_IMMEDIATE_RESPONSE_20261201.md', 'scope': '即应订正规则、范围与用户决定'},
    {'path': 'docs/review/ONLINE_CASE_MISSES_20261201.md', 'scope': '网上卦例：结果很快揭晓的一生一克盘应在本用'},
]


# 文王卦序的上下卦与八卦五行，用来独立算出本用、变用与体的生克（与 interview-monthly-lib.mjs 的 independentFacts 同法）。
PAIRS = ('乾乾 坤坤 坎震 艮坎 坎乾 乾坎 坤坎 坎坤 巽乾 乾兑 坤乾 乾坤 乾离 离乾 坤艮 震坤 兑震 艮巽 坤兑 巽坤 离震 艮离 艮坤 坤震 乾震 艮乾 艮震 兑巽 坎坎 离离 兑艮 震巽 乾艮 震乾 离坤 坤离 巽离 离兑 坎艮 震坎 艮兑 巽震 兑乾 乾巽 兑坤 坤巽 兑坎 坎巽 兑离 离巽 震震 艮艮 巽艮 震兑 震离 离艮 巽巽 兑兑 巽坎 坎兑 巽兑 震艮 坎离 离坎').split()
BITS = {'乾':'111','兑':'110','离':'101','震':'100','巽':'011','坎':'010','艮':'001','坤':'000'}
BY_BITS = {v: k for k, v in BITS.items()}
ELEMENT = {'乾':'金','兑':'金','离':'火','震':'木','巽':'木','坎':'水','艮':'土','坤':'土'}
GEN = {'木':'火','火':'土','土':'金','金':'水','水':'木'}
CTL = {'木':'土','火':'金','土':'水','金':'木','水':'火'}


def immediate_outcome(hex_id, line):
    upper, lower = PAIRS[hex_id - 1]
    bits = list(BITS[lower] + BITS[upper])
    changed = bits[:]; changed[line - 1] = '0' if bits[line - 1] == '1' else '1'
    lower_moving = line <= 3
    use, body = (lower, upper) if lower_moving else (upper, lower)
    changed_use = BY_BITS[''.join(changed[0:3] if lower_moving else changed[3:6])]
    def rel(t):
        b, o = ELEMENT[body], ELEMENT[t]
        return 'gen' if GEN[o] == b else 'ctl' if CTL[o] == b else 'other'
    u, c = rel(use), rel(changed_use)
    if (u, c) == ('gen', 'ctl'):
        return 'favourable'
    if (u, c) == ('ctl', 'gen'):
        return 'difficult'
    return None


def load_draft(path):
    spec = importlib.util.spec_from_file_location('draft', path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--hex', type=int, required=True)
    ap.add_argument('--draft', required=True)
    ap.add_argument('--editor', required=True)
    args = ap.parse_args()
    stem = f'hex-{args.hex:03d}'
    draft = load_draft(args.draft)
    src_path = SRC / f'{stem}.json'
    source = json.loads(src_path.read_text(encoding='utf-8'))
    base = json.loads((BASE / f'{stem}.json').read_text(encoding='utf-8'))
    line = draft.LINE
    want = immediate_outcome(args.hex, draft.LINE)
    if want is None:
        sys.exit('this line is not a use/changed-use generate-control conflict')
    # 原稿已依本用的月份不动；草稿只写需要改的月份。
    todo = [d[1] for d in base if d[0] == draft.LINE and d[2] != want]
    todo_months = [m for m in MONTHS if QI[m] in todo]
    for a in source['articles']:
        if a['movingLine'] == draft.LINE and a.get('decisionCorrection') and a['monthBranch'] not in todo_months:
            todo_months.append(a['monthBranch'])
    if set(draft.ARTICLES) != set(todo_months):
        sys.exit(f'draft must cover exactly these months: {"".join(todo_months)}')
    archive_path = ARCHIVE / f'{stem}.json'
    archived = json.loads(archive_path.read_text(encoding='utf-8')) if archive_path.exists() else {'primaryId': args.hex, 'articles': []}
    done_keys = {(a['movingLine'], a['monthBranch']) for a in archived['articles']}
    changed = []
    for i, a in enumerate(source['articles']):
        if a['movingLine'] != line or a['monthBranch'] not in draft.ARTICLES:
            continue
        month = a['monthBranch']
        old = next(d for d in base if d[0] == line and d[1] == QI[month])
        group = draft.GROUPS[QI[month]]
        new = draft.ARTICLES[month]
        prev = a.get('decisionCorrection')
        if (line, month) not in done_keys:
            archived['articles'].append({k: a[k] for k in a if k != 'decisionCorrection'})
        new_outcome = want
        article = {
            'movingLine': line, 'monthBranch': month, 'outcome': new_outcome,
            'title': new['title'], 'short': new['short'], 'paragraphs': new['paragraphs'],
            'judgment': group['judgment'], 'timing': group['timing'],
            'decisionCorrection': {
                'rule': 'immediate-response', 'decidedBy': '用户 2026-12-01',
                'reason': group['reason'],
                'old': {'outcome': old[2], 'judgment': old[9], 'timing': old[10]},
                'new': {'outcome': new_outcome, 'judgment': group['judgment'], 'timing': group['timing']},
                'quotes': [RULE_QUOTE], 'sourceEvidence': EVIDENCE,
                'replacedArticle': f'sources/editorial/interview-pass/monthly-immediate-response-replaced/{stem}.json',
            },
        }
        source['articles'][i] = article
        changed.append(f'{args.hex}/{line}/{month}')
    if len(changed) != len(draft.ARTICLES):
        sys.exit(f'expected {len(draft.ARTICLES)} articles on line {line}, changed {len(changed)}')
    ARCHIVE.mkdir(parents=True, exist_ok=True)
    archived['articles'].sort(key=lambda a: (a['movingLine'], MONTHS.index(a['monthBranch'])))
    archive_path.write_text(json.dumps(archived, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    raw = json.dumps(source, ensure_ascii=False, indent=2) + '\n'
    src_path.write_text(raw, encoding='utf-8')
    receipt_path = RECEIPTS / f'{stem}.json'
    receipt = json.loads(receipt_path.read_text(encoding='utf-8'))
    receipt['sourceSha256'] = hashlib.sha256(raw.encode('utf-8')).hexdigest()
    receipt['immediateResponseRevision'] = {
        'date': datetime.now(timezone.utc).isoformat(timespec='seconds'),
        'editor': args.editor,
        'rule': 'docs/review/INTERVIEW_IMMEDIATE_RESPONSE_20261201.md',
        'articlesRewritten': changed,
        'rewrittenArticlesReadInFull': len(changed),
        'unchangedArticles': 72 - len(changed),
        'line': line, 'immediateOutcome': want,
        'note': '新写篇目由订正者全文写成并读回；其余篇目正文未动，沿用原作者全文读回。wholeArticlesRead 的 72 篇由这两部分合成。',
        'reviewerIsHuman': False,
        'independentFullReviewStatus': 'pending',
    }
    receipt_path.write_text(json.dumps(receipt, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({'hex': args.hex, 'line': line, 'changed': len(changed)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
