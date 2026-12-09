/**
 * 全点击式问事 on the formal product catalog: the six categories and 30 entries of
 * data/product-categories.json, each entry asked as itself (its fixed questions stay behind
 * it), the click-only home entry, the 断语 lookup through createProductRepository, and how a cast
 * carries its question and 断语 into 问事录.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';

// 这里测的是开放时的起卦流程：梅花易数总开关（src/domain/launch.ts，2026-12-09 起默认关）在本文件里打开。
// 关着时的样子见 tests/meihua-closed.test.tsx。
vi.mock('../src/domain/launch', () => ({ MEIHUA_OPEN: true }));
import { placeStore } from '../src/ui/placeStore';
import { PAPER } from '../src/ui/paper';
import { useState } from 'react';
import productFile from '../../../data/product-categories.json';
import labelsFile from '../src/data/product-catalog.labels.json';
import { DOMAINS, allQuestions, allSubtypes, catalogProblems, catalogQuestions, enabledQuestions, shownQuestion, productContext, questionById, questionWording, readinessOf } from '../src/domain/questionCatalog';
import { calculationGroups, castingDateOf, judgmentFor, readableCalculation, seasonOf, windowBody, windowDates, type JudgmentInput, type ProductJudgment } from '../src/domain/judgment';
import { chargesToday, fillJudgment, freezeCast, judgmentInput, recordKind, withJudgment, type CastRecord } from '../src/domain/cast';
import { createHistory } from '../src/domain/history';
import { createJournal } from '../src/domain/journal';
import { sameMatterCandidate } from '../src/domain/sameMatter';
import { INITIAL_RITUAL, ritualReducer } from '../src/domain/ritual';
import { STRINGS } from '../src/domain/i18n';
import { defaultSettings } from '../src/domain/settings';
import { EMPTY_FORM, HomeOverlay, UI_METHODS, type EntryForm } from '../src/ui/HomeOverlay';
import { castRequest, entryProblem } from '../src/ui/entry';
import { ReadingView } from '../src/ui/ReadingView';
import { RecordDetail } from '../src/ui/RecordDetail';
import { ReferenceSheet } from '../src/ui/ReferenceSheet';
import { memoryStore, testKnowledge } from './helpers';

afterEach(cleanup);

type File = typeof productFile;
const INTERVIEW = 'career.interview.interview-pass';
/** The entry 求职录用: the question asked, reading the interview 断语. */
const JOB = 'career.interview';

function Home({ onChange, onTitle = () => {}, busy = false }: { onChange?: (f: EntryForm) => void; onTitle?: () => void; busy?: boolean }) {
  const [form, setForm] = useState<EntryForm>(EMPTY_FORM);
  return (
    <HomeOverlay
      t={STRINGS.zh}
      settings={{ ...defaultSettings(), lang: 'zh' }}
      form={form}
      error={null}
      onForm={(f) => {
        setForm(f);
        onChange?.(f);
      }}
      onSettings={() => {}}
      onEnter={() => {}}
      onLibrary={() => {}}
      onHistory={() => {}}
      onTitle={onTitle}
      onDebug={() => {}}
      pace="full"
      busy={busy}
    />
  );
}

/** On paper 首页 has one way in: 开始问卦 opens 立问, where the six fields are. */
function toAsk() {
  if (PAPER) fireEvent.click(screen.getByRole('button', { name: /开始问卦/ }));
}

/** On paper the hour and the method are on the confirm page: choose 求职录用 to get there. */
function toConfirm() {
  if (!PAPER) return;
  fireEvent.click(screen.getByRole('radio', { name: '事业工作' }));
  fireEvent.click(screen.getByRole('button', { name: /求职录用/ }));
}

/** Fields that would bring up the system keyboard. */
const keyboardFields = () => [...document.querySelectorAll('textarea, input, [contenteditable="true"]')].filter((el) => !['checkbox', 'datetime-local', 'date'].includes((el as HTMLInputElement).type));

/** A cast of 水风井 九五 in 亥月 on 2026-11-11 (己丑日): its 断语 is written. */
const WELL: JudgmentInput = { questionId: INTERVIEW, primaryId: 48, movingLine: 5, method: 'classical-time', monthBranch: '亥', dayGanzhi: '己丑', localWallClock: '2026-11-11T09:00' };

/** Entries with several written questions offer each of them (近期财运, 2026-12-02). 财运 is held back from the
 *  first release (2026-12-04), so its entry is one pending question again until it returns. */
const SEVERAL: Record<string, [string, string][]> = {};

describe('QuestionCatalog = the formal product catalog', () => {
  it('has its six categories and 30 entries in order, each the one question it asks, with the fixed questions behind them', () => {
    const file = productFile as File;
    expect(DOMAINS.map((d) => [d.domain_id, d.label.zh])).toEqual([
      ['career', '事业工作'],
      ['wealth', '财富财运'],
      ['relationships', '感情姻缘'],
      ['health', '健康疾病'],
      ['home', '家庭家宅'],
      ['search', '寻人失物'],
    ]);
    for (const [i, d] of DOMAINS.entries()) {
      expect(d.subtypes.map((s) => [s.subtype_id, s.label.zh])).toEqual(file.categories[i].subcategories.map((s) => [s.id, s.label]));
      for (const s of d.subtypes) {
        expect(s.questions.map((q) => [q.question_id, q.question_text.zh])).toEqual(SEVERAL[s.subtype_id] ?? [[s.subtype_id, s.label.zh]]);
      }
    }
    expect(allSubtypes()).toHaveLength(30);
    expect(allQuestions()).toHaveLength(30);
    // 近期财运 held back (2026-12-04): its entry is one pending question, still resolvable for older records.
    expect(questionById('wealth.income')).toMatchObject({ authored: false });
    expect(readinessOf(questionById('wealth.income')!)).toBe('pending');
    // The catalog's own questions stay resolvable (records cast before entries), under their entry.
    expect(catalogQuestions().map((q) => q.question_id)).toEqual(file.categories.flatMap((c) => c.subcategories.flatMap((s) => s.questions.map((q) => q.id))));
    expect(questionById(INTERVIEW)).toMatchObject({ subtype_id: JOB, question_text: { zh: '这次面试能通过吗？' } });
    expect(catalogProblems()).toEqual([]);
  });

  it('gives every question a classical category, an English wording and its mode', async () => {
    const { library } = await testKnowledge();
    const categories = new Set(library.listDomains().map((d) => d.id));
    for (const q of [...allQuestions(), ...catalogQuestions()]) {
      expect(q.question_id.startsWith(`${q.domain_id}.`)).toBe(true);
      if (q.mode === 'narrative') expect(categories.has(q.classical_domain_id!)).toBe(true);
      expect(q.question_text.en).not.toBe(q.question_text.zh);
      if (q.mode !== 'narrative') expect(q.paragraphs.length).toBeGreaterThan(0);
    }
    for (const s of allSubtypes()) expect(enabledQuestions(s)).toHaveLength(SEVERAL[s.subtype_id]?.length ?? 1);
    // Entries ask nothing finer: no fixed options, 跳槽去留 included.
    expect(allQuestions().filter((q) => q.conditions?.length).map(q => q.question_id)).toEqual([]);
    // Health is traditional reference only; 现实寻人线索 is the separate guidance entry.
    expect(allQuestions().filter((q) => q.domain_id === 'health').map((q) => q.mode)).toEqual(['reference', 'reference', 'reference', 'reference']);
    expect(readinessOf(questionById('search.direction.symbolism')!)).toBe('reference');
    expect(readinessOf(questionById('search.missing-contact')!)).toBe('pending'); // held back 2026-12-04
    expect(readinessOf(questionById('search.person-leads.guidance')!)).toBe('guidance');
    // Each written entry reads its own manuscript library.
    const written = [
      [JOB, INTERVIEW], ['career.promotion-pay', 'career.promotion-pay.promotion'],
      ['career.job-change', 'career.job-change.decision'], ['career.workplace', 'career.job-stability.layoff'],
      ['relationships.affection', 'relationships.new-partner.opportunity'],
      ['relationships.confession', 'relationships.confession.decision'],
      ['relationships.dating', 'relationships.developing.relationship'],
      ['relationships.reconciliation', 'relationships.reconciliation.reconcile'],
      ['relationships.married-life', 'relationships.married-life.continuation'],
      ['search.pets', 'search.pets.recovery'],
    ];
    expect(allQuestions().filter((q) => readinessOf(q) === 'written').map((q) => [q.question_id, q.content_id])).toEqual(written);
    expect(allQuestions().filter((q) => q.mode === 'narrative' && !written.some(([id]) => id === q.question_id)).every((q) => q.content_id === null)).toBe(true);
    expect(questionById('career.promotion-pay.pay-rise')).toMatchObject({ enabled: false, subtype_id: 'career.promotion-pay' });
  });

  it('finds a missing English label or an option without a name', () => {
    const labels = structuredClone(labelsFile) as unknown as { questions: Record<string, string>; contextFields: { objectKind: { options: Record<string, unknown> } } };
    delete labels.questions[INTERVIEW];
    delete labels.contextFields.objectKind.options.phone;
    const problems = catalogProblems(productFile as never, labels as never).join('\n');
    expect(problems).toMatch(/career\.interview\.interview-pass: no English wording/);
    expect(problems).toMatch(/objectKind=phone/);
  });

  it('turns chosen options into the catalog’s context (years as numbers) and words the question', () => {
    const pay = questionById('career.promotion-pay.pay-rise')!;
    const year = String(new Date().getFullYear());
    expect(pay.conditions?.[0]).toMatchObject({ condition_id: 'targetYear', kind: 'year' });
    expect(pay.conditions?.[0].options.map((o) => o.option_id)).toEqual([year, String(Number(year) + 1)]);
    expect(productContext(pay, { targetYear: year })).toEqual({ targetYear: Number(year) });
    expect(questionWording(pay, { targetYear: year }, 'zh')).toBe(`${year}年能获得加薪吗？`);
    const lost = questionById('search.lost-object.recovery')!;
    expect(lost.conditions?.[0].options.map((o) => o.label.zh)).toEqual(['钥匙', '钱包', '手机', '证件文件', '首饰', '其他物品']);
  });
});

describe('click-only home', () => {
  it.runIf(PAPER)('立问: six fields in one list, one open at a time, each showing its own entries, tagged by what they offer', () => {
    render(<Home />);
    toAsk();
    const list = screen.getByRole('radiogroup', { name: STRINGS.zh.domainLabel });
    expect(within(list).getAllByRole('radio')).toHaveLength(6);
    for (const d of DOMAINS) {
      fireEvent.click(within(list).getByRole('radio', { name: d.label.zh }));
      expect([...document.querySelectorAll('.fold-body button span')].map((b) => b.textContent)).toEqual(d.subtypes.map((s) => s.label.zh));
      expect(within(list).getByRole('radio', { name: d.label.zh }).getAttribute('aria-checked')).toBe('true');
      expect(document.querySelectorAll('.fold-body')).toHaveLength(1);
    }
    fireEvent.click(within(list).getByRole('radio', { name: '事业工作' }));
    // 2026-12-04：只开放 monthly-preview 已写满的十二项；考试选拔、能否转正标「即将上线」，点不了。
    expect(screen.getAllByText(STRINGS.zh.scriptPendingTag)).toHaveLength(2);
    expect((screen.getByRole('button', { name: /考试选拔/ }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: /能否转正/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(list).getByRole('radio', { name: '健康疾病' }));
    expect(screen.getAllByText(STRINGS.zh.referenceTag)).toHaveLength(4);
  });

  it.runIf(PAPER)('立问 → 确认: an entry is chosen with one tap; 改选 goes back to its field, open', () => {
    let last: EntryForm = EMPTY_FORM;
    render(<Home onChange={(f) => (last = f)} />);
    toAsk();
    expect(keyboardFields()).toHaveLength(0);
    fireEvent.click(screen.getByRole('radio', { name: '事业工作' }));
    fireEvent.click(screen.getByRole('button', { name: /求职录用/ }));
    expect(last).toMatchObject({ questionId: JOB, domainId: 'domain-09', topicId: 'career' });
    expect(screen.getByRole('region', { name: STRINGS.zh.confirmTitle })).toBeTruthy();
    expect(entryProblem(last)).toBeNull();
    // 求职录用 asks the interview day (optional; blank when already interviewed).
    const day = screen.getByLabelText(STRINGS.zh.interviewDateLabel) as HTMLInputElement;
    fireEvent.change(day, { target: { value: '2099-01-08' } });
    expect(last.eventDate).toBe('2099-01-08');
    expect(entryProblem(last)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /所问之事.*求职录用/ }));
    expect(screen.getByRole('button', { name: /求职录用/ }).getAttribute('aria-current')).toBe('true');
    // 没上线的点了也不选（考试选拔）。
    fireEvent.click(screen.getByRole('button', { name: /考试选拔/ }));
    expect(last.questionId).toBe(JOB);
    fireEvent.click(screen.getByRole('button', { name: /晋升加薪/ }));
    expect(last.questionId).toBe('career.promotion-pay');
    expect(screen.getByRole('region', { name: STRINGS.zh.confirmTitle })).toBeTruthy();
    expect(keyboardFields()).toHaveLength(0);
  });

  it.skipIf(PAPER)('opens each of the six categories to its own subcategories, tagged by what they offer', () => {
    render(<Home />);
    toAsk();
    const grid = screen.getByRole('radiogroup', { name: STRINGS.zh.domainLabel });
    expect(within(grid).getAllByRole('radio')).toHaveLength(6);
    for (const d of DOMAINS) {
      fireEvent.click(within(grid).getByRole('radio', { name: d.label.zh }));
      const drawer = screen.getByRole('dialog', { name: d.label.zh });
      expect([...drawer.querySelectorAll('.subtype-grid button span')].map((b) => b.textContent)).toEqual(d.subtypes.map((s) => s.label.zh));
      expect(within(grid).getByRole('radio', { name: d.label.zh }).getAttribute('aria-checked')).toBe('true');
      fireEvent.click(within(drawer).getByRole('button', { name: STRINGS.zh.close }));
    }
    // 事业工作 is written through (2026-11-14: 能否转正 took 项目任务's place): no entry says 整理中.
    fireEvent.click(within(grid).getByRole('radio', { name: '事业工作' }));
    expect(screen.queryByText(STRINGS.zh.scriptPendingTag)).toBeNull();
    expect([...document.querySelectorAll('.subtype-grid button span')].map((b) => b.textContent)).toEqual(['求职录用', '晋升加薪', '跳槽去留', '职场情况', '考试选拔', '能否转正']);
    fireEvent.click(screen.getByRole('button', { name: STRINGS.zh.close }));
    fireEvent.click(within(grid).getByRole('radio', { name: '健康疾病' }));
    expect(screen.getAllByText(STRINGS.zh.referenceTag)).toHaveLength(4);
  });

  it.skipIf(PAPER)('chooses an entry with one tap (the entry is the question) and never offers a keyboard', () => {
    let last: EntryForm = EMPTY_FORM;
    render(<Home onChange={(f) => (last = f)} />);
    toAsk();
    expect(keyboardFields()).toHaveLength(0);
    fireEvent.click(screen.getByRole('radio', { name: '事业工作' }));
    fireEvent.click(screen.getByRole('button', { name: /求职录用/ }));
    // Nothing finer to pick: the drawer closes on the entry itself.
    expect(last).toMatchObject({ questionId: JOB, domainId: 'domain-09', topicId: 'career' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText(STRINGS.zh.scriptPendingNote)).toBeNull();
    expect(entryProblem(last)).toBeNull();
    // Change to another entry without adding a second question selector.
    // The entry's name is said once (所问之事 · 求职录用 / 求职录用 would repeat it).
    expect(document.querySelector('.chosen-kicker > span')!.textContent).toBe(STRINGS.zh.askedMatter);
    fireEvent.click(screen.getByRole('button', { name: /所问之事.*求职录用/ }));
    const drawer = screen.getByRole('dialog', { name: '事业工作' });
    expect(within(drawer).getByRole('button', { name: /求职录用/ }).getAttribute('aria-current')).toBe('true');
    fireEvent.click(within(drawer).getByRole('button', { name: /考试选拔/ }));
    expect(last.questionId).toBe('career.exams');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByText(STRINGS.zh.scriptPendingNote)).toBeNull();
    expect(keyboardFields()).toHaveLength(0);
  });

  it('chooses 跳槽去留 with one tap, like every other entry (no options to pick)', () => {
    let last: EntryForm = EMPTY_FORM;
    render(<Home onChange={(f) => (last = f)} />);
    toAsk();
    fireEvent.click(screen.getByRole('radio', { name: '事业工作' }));
    fireEvent.click(screen.getByRole('button', { name: '跳槽去留' }));
    expect(screen.queryByRole('button', { name: '现在适合辞去当前工作吗？' })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: '这次最看重什么' })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(last).toMatchObject({ questionId: 'career.job-change', conditions: {} });
    expect(entryProblem(last)).toBeNull();
  });

  it('reads the job-change 断语 without any option chosen', async () => {
    const { product } = await testKnowledge();
    // All 64 are written (2026-11-13).
    for (let id = 1; id <= 64; id += 9) {
      const j = await judgmentFor(product, questionById('career.job-change')!, { ...WELL, questionId: 'career.job-change', primaryId: id, movingLine: 1 + (id % 6) });
      expect(j).toMatchObject({ state: 'ready', contentQuestionId: 'career.job-change.decision', primaryId: id });
      expect((j as ProductJudgment).paragraphs).toHaveLength(4);
    }
    expect(await judgmentFor(product, questionById('career.job-change')!, { ...WELL, questionId: 'career.job-change', primaryId: 64, movingLine: 6 })).toMatchObject({ state: 'ready' });
  });

  it('gives no 断语 for an entry not yet live (考试选拔: its old drafts stay unread)', async () => {
    const { product } = await testKnowledge();
    for (const id of [1, 28, 64]) {
      const j = await judgmentFor(product, questionById('career.exams')!, { ...WELL, questionId: 'career.exams', primaryId: id, movingLine: 1 + (id % 6) });
      expect(j).toMatchObject({ state: 'missing', reason: 'pending-authoring' });
    }
  });

  it('asks no fixed option for an entry (宠物走失 is chosen at once; 物品找回 is not live yet)', () => {
    let last: EntryForm = EMPTY_FORM;
    render(<Home onChange={(f) => (last = f)} />);
    toAsk();
    fireEvent.click(screen.getByRole('radio', { name: '寻人失物' }));
    expect((screen.getByRole('button', { name: /物品找回/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: /宠物走失/ }));
    expect(screen.queryByRole('radiogroup', { name: '物品类型' })).toBeNull();
    expect(last).toMatchObject({ questionId: 'search.pets', conditions: {} });
    expect(entryProblem(last)).toBeNull();
  });

  it('offers a reference entry to read at once: no method, no pace, 查看说明', () => {
    let last: EntryForm = EMPTY_FORM;
    render(<Home onChange={(f) => (last = f)} />);
    toAsk();
    fireEvent.click(screen.getByRole('radio', { name: '健康疾病' }));
    fireEvent.click(screen.getByRole('button', { name: /身体象意/ }));
    expect(last.questionId).toBe('health.condition');
    expect(screen.getByText(STRINGS.zh.referenceNote)).toBeTruthy();
    expect(screen.queryByRole('radiogroup', { name: STRINGS.zh.paceLabel })).toBeNull();
    expect(screen.getByRole('button', { name: STRINGS.zh.readReference })).toBeTruthy();
    expect(entryProblem(last)).toBeNull();
  });

  it.skipIf(PAPER)('lets the tray be pulled down and back by its head, stays where it is let go, and a tap folds it', () => {
    localStorage.removeItem('wengua.trayOffset.v1');
    // jsdom has no PointerEvent: a mouse event carrying a pointerId stands in for it.
    const w = window as unknown as { PointerEvent?: unknown };
    w.PointerEvent ??= class extends MouseEvent {
      pointerId: number;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 0;
      }
    };
    const { container } = render(<Home />);
    const tray = container.querySelector('form.home-panel') as HTMLElement;
    Object.defineProperty(tray, 'offsetHeight', { configurable: true, value: 410 });
    const head = screen.getByRole('button', { name: STRINGS.zh.trayGrip });
    head.setPointerCapture = () => {};
    const drag = (dy: number) => {
      fireEvent.pointerDown(head, { pointerId: 1, button: 0, clientY: 500 });
      fireEvent.pointerMove(head, { pointerId: 1, clientY: 500 + dy });
      fireEvent.pointerUp(head, { pointerId: 1, clientY: 500 + dy });
    };
    drag(120);
    expect(tray.style.getPropertyValue('--tray-y')).toBe('120px');
    expect(localStorage.getItem('wengua.trayOffset.v1')).toBe('120');
    // Never below its head (410 − 64), never above fully open.
    drag(900);
    expect(tray.style.getPropertyValue('--tray-y')).toBe('346px');
    drag(-2000);
    expect(tray.style.getPropertyValue('--tray-y')).toBe('');
    // A tap folds it down to its head; another opens it.
    drag(0);
    expect(tray.style.getPropertyValue('--tray-y')).toBe('346px');
    drag(0);
    expect(tray.style.getPropertyValue('--tray-y')).toBe('');
    fireEvent.keyDown(head, { key: 'ArrowDown' });
    expect(tray.style.getPropertyValue('--tray-y')).toBe('40px');
    // To 藏经阁 and back: the tray is fully open again.
    act(() => placeStore.set('library'));
    act(() => placeStore.set('altar'));
    expect(tray.style.getPropertyValue('--tray-y')).toBe('');
    expect(localStorage.getItem('wengua.trayOffset.v1')).toBe('0');
    localStorage.removeItem('wengua.trayOffset.v1');
  });

  it('holds the button while the 断语 is looked up', () => {
    render(<Home busy />);
    toAsk();
    // On paper the button is on the confirm page, once a matter is chosen.
    if (PAPER) {
      fireEvent.click(screen.getByRole('radio', { name: '事业工作' }));
      fireEvent.click(screen.getByRole('button', { name: /求职录用/ }));
    }
    const b = screen.getByRole('button', { name: STRINGS.zh.castingNow });
    expect(b.hasAttribute('disabled')).toBe(true);
  });

  it.skipIf(PAPER)('has a ← on the home that goes back to the title screen', () => {
    let backs = 0;
    render(<Home onTitle={() => (backs += 1)} />);
    toAsk();
    fireEvent.click(screen.getByRole('button', { name: '返回标题页' }));
    expect(backs).toBe(1);
  });

  it('失联寻人 is held back (2026-12-04): shown, coming soon, not chosen', () => {
    let last: EntryForm = EMPTY_FORM;
    render(<Home onChange={(f) => (last = f)} />);
    toAsk();
    fireEvent.click(screen.getByRole('radio', { name: '寻人失物' }));
    const entry = screen.getByRole('button', { name: /失联寻人/ }) as HTMLButtonElement;
    expect(entry.disabled).toBe(true);
    fireEvent.click(entry);
    expect(last.questionId).not.toBe('search.missing-contact');
  });

  it('takes casting numbers on an in-app pad and no longer offers 字占', () => {
    let last: EntryForm = EMPTY_FORM;
    render(<Home onChange={(f) => (last = f)} />);
    toAsk();
    toConfirm();
    expect(UI_METHODS).not.toContain('text');
    fireEvent.click(screen.getByRole('button', { name: /更多起卦方式/ }));
    // It opens on the method in use, 年月日时; ← shows the others.
    expect(screen.getByRole('heading', { name: '年月日时' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: STRINGS.zh.back }));
    expect(screen.queryByRole('radio', { name: '字占' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: '物数' }));
    fireEvent.click(screen.getByRole('button', { name: /数得几数/ }));
    fireEvent.click(screen.getByRole('button', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(last.count).toBe('12');
    fireEvent.click(screen.getByRole('button', { name: STRINGS.zh.digitBack }));
    expect(last.count).toBe('1');
    expect(keyboardFields()).toHaveLength(0);
  });

  it('keeps each method on its own: switching starts empty, ← back to the list clears what was chosen', () => {
    let last: EntryForm = EMPTY_FORM;
    render(<Home onChange={(f) => (last = f)} />);
    toAsk();
    toConfirm();
    fireEvent.click(screen.getByRole('button', { name: /更多起卦方式/ }));
    fireEvent.click(screen.getByRole('button', { name: STRINGS.zh.back }));
    // 物数: 38, then ← back to the list, then 声音: its count is not 物数's.
    fireEvent.click(screen.getByRole('radio', { name: '物数' }));
    fireEvent.click(screen.getByRole('button', { name: /数得几数/ }));
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    fireEvent.click(screen.getByRole('button', { name: '8' }));
    expect(last).toMatchObject({ method: 'object-count', count: '38' });
    fireEvent.click(screen.getByRole('button', { name: STRINGS.zh.back }));
    expect(last).toMatchObject({ method: 'classical-time', count: '' });
    fireEvent.click(screen.getByRole('radio', { name: '声音' }));
    expect(last).toMatchObject({ method: 'sound-count', count: '' });
    // Switching straight from 声音 (with a number) to 物数 also starts empty.
    fireEvent.click(screen.getByRole('button', { name: /闻声几数/ }));
    fireEvent.click(screen.getByRole('button', { name: '5' }));
    expect(last.count).toBe('5');
    fireEvent.click(screen.getByRole('button', { name: STRINGS.zh.back }));
    fireEvent.click(screen.getByRole('radio', { name: '物象方位' }));
    // 物象方位 has its own page with ← back: what was picked there is cleared on the way out.
    fireEvent.click(screen.getByRole('radio', { name: /^乾/ }));
    fireEvent.click(screen.getByRole('radio', { name: /^北/ }));
    expect(last).toMatchObject({ method: 'object-direction', objectTrigram: '乾', directionTrigram: '坎', count: '' });
    fireEvent.click(screen.getByRole('button', { name: STRINGS.zh.back }));
    expect(last).toMatchObject({ method: 'classical-time', objectTrigram: '', directionTrigram: '' });
    expect(screen.getByRole('radio', { name: '年月日时' }).getAttribute('aria-checked')).toBe('true');
  });
});

describe('reference and guidance', () => {
  it('shows the explanation, the steps to take and the source, with nothing cast', async () => {
    const { library } = await testKnowledge();
    const q = questionById('search.person-leads.guidance')!;
    render(<ReferenceSheet t={STRINGS.zh} lang="zh" question={q} conditions={{}} sectionTitle={(id) => library.getSection(id)?.title ?? null} onClose={() => {}} />);
    const sheet = screen.getByRole('dialog', { name: q.question_text.zh });
    expect(within(sheet).getAllByRole('note')[0].textContent).toMatch(/911/);
    for (const p of q.paragraphs) expect(within(sheet).getByText(p)).toBeTruthy();
    expect(within(sheet).getByText(q.practical_advice[0])).toBeTruthy();
    // Pure guidance with no classical source names none.
    expect(within(sheet).queryByText(/出处/)).toBeNull();
    expect(within(sheet).getByText(STRINGS.zh.referenceNoCast)).toBeTruthy();
    cleanup();
    const review = questionById('search.last-location.review')!;
    render(<ReferenceSheet t={STRINGS.zh} lang="zh" question={review} conditions={{}} sectionTitle={(id) => library.getSection(id)?.title ?? null} onClose={() => {}} />);
    expect(screen.getByText('出处：《梅花易数·失物占第十五》')).toBeTruthy();
  });

  it('is refused by the cast itself', async () => {
    const { library } = await testKnowledge();
    const f = { ...EMPTY_FORM, questionId: 'health.condition.condition', topicId: 'health' as const, domainId: 'domain-16' };
    expect(() => freezeCast(library, castRequest(f, { lang: 'zh', timeZone: 'UTC', calendarPolicy: {} }))).toThrow(/read, not cast/);
  });
});

describe('断语 lookup (createProductRepository)', () => {
  it('gives the written 断语 for this exact question, chart, month and day', async () => {
    const { product } = await testKnowledge();
    const j = (await judgmentFor(product, questionById(INTERVIEW)!, WELL)) as ProductJudgment;
    expect(j).toMatchObject({ state: 'ready', source: 'product', questionId: INTERVIEW, primaryId: 48, movingLine: 5, castingDate: '2026-11-11', dayGanzhi: '己丑', monthBranch: '亥' });
    expect(j.title).toBeTruthy();
    expect(j.short.length).toBeGreaterThan(20);
    expect(j.paragraphs.map((p) => p.slice(0, 3))).toEqual(['开局：', '过程：', '结局：', '总断：']);
    // 应期 stands apart, each window with its own event, 吉凶 and dates (worked out from the casting day).
    expect(j.timing?.windows.length).toBeGreaterThan(0);
    for (const w of j.timing!.windows) {
      expect(['吉', '凶']).toContain(w.valence);
      expect(w.dates.every((d) => d >= '2026-11-11')).toBe(true);
    }
    expect(j.paragraphs.join()).not.toMatch(/应期/);
    expect(j.calculation.join()).toMatch(/月令：亥月/);
    expect(j.sources).toEqual(['求名占第九']);
  });

  it('never stands in another question’s, review draft or unwritten text', async () => {
    const { product } = await testKnowledge();
    const at = (id: string, extra: Partial<JudgmentInput> = {}) => judgmentFor(product, questionById(id)!, { ...WELL, questionId: id, ...extra });
    expect(await at('career.interview.job-offer')).toEqual({ state: 'missing', season: 'winter', reason: 'pending-authoring' });
    expect(await at('wealth.debt.receivable')).toMatchObject({ state: 'missing', reason: 'pending-review' });
    expect(await at('search.lost-object.recovery', { conditions: { objectKind: 'phone' } })).toMatchObject({ state: 'ready', questionId: 'search.lost-object.recovery' });
    expect(await at('search.valuables.recovery', { conditions: { objectKind: 'phone' } })).toMatchObject({ state: 'missing', reason: 'pending-authoring' });
    // The stored dates use the number-based (先天) method. A 后天 cast still receives the prose.
    expect(await at(INTERVIEW, { method: 'object-direction' })).toMatchObject({ state: 'ready', timing: { windows: [] } });
    // No month or day: nothing to look up by.
    expect(await at(INTERVIEW, { monthBranch: null })).toMatchObject({ state: 'missing', reason: 'requires-context' });
  });

  it('shows the 计算说明 without bookkeeping ids, naming sources by title', () => {
    const lines = ['月令：亥月。旺衰与旬空分别计算。', '空亡依据：八卦配支补充法，版本trigram-void-2.1.0。', '变用离囚仍克体，依mh-117保留末后牵制。', '判断口径：interview-evidence-1.0.0。稿件版本：interview-pass-2.1.0。'];
    expect(readableCalculation(lines, (id) => (id === 'mh-117' ? '体用总诀' : null))).toEqual(['月令：亥月。旺衰与旬空分别计算。', '空亡依据：八卦配支补充法。', '变用离囚仍克体，依《体用总诀》保留末后牵制。']);
  });

  it('groups the 计算说明 as 历法 / 卦象 / 体用 / 取期, and writes window dates for scanning', () => {
    const lines = ['月令：亥月。', '起卦日：2026-11-12，庚寅日。', '本互变：风地观 → 山地剥 → 风水涣，本卦六二动。', '本用坤土囚，原体巽木相。', '本用受体所克，变用生体。', '体克用须实际处理，依mh-117。', '判断口径：interview-evidence-1.0.0。稿件版本：interview-pass-2.1.0。', '吉应 · 收尾：取变用坎水所应亥、子日。'];
    expect(calculationGroups(lines, (id) => (id === 'mh-117' ? '体用总诀' : null))).toEqual([
      { group: 'calendar', lines: ['月令：亥月。', '起卦日：2026-11-12，庚寅日。'] },
      { group: 'chart', lines: ['本互变：风地观 → 山地剥 → 风水涣，本卦六二动。'] },
      { group: 'bodyUse', lines: ['本用坤土囚，原体巽木相。', '本用受体所克，变用生体。', '体克用须实际处理，依《体用总诀》。'] },
      { group: 'timing', lines: ['吉应 · 收尾：取变用坎水所应亥、子日。'] },
    ]);
    // A line after 判断口径 that gives no date is still about 取期.
    expect(calculationGroups(['判断口径：x。', '中后阶段可以查分工，日期无充分依据。'], () => null)).toEqual([{ group: 'timing', lines: ['中后阶段可以查分工，日期无充分依据。'] }]);
    expect(windowDates(['2026-11-22', '2026-11-21'], '2026-11-12', 'zh')).toBe('11月21–22日');
    expect(windowDates(['2026-11-14', '2026-11-17'], '2026-11-12', 'zh')).toBe('11月14日、17日');
    expect(windowDates(['2026-11-30', '2026-12-01', '2026-12-05'], '2026-11-12', 'zh')).toBe('11月30日–12月1日、5日');
    expect(windowDates(['2027-01-03'], '2026-12-28', 'zh')).toBe('2027年1月3日');
    expect(windowDates(['2026-11-21', '2026-11-22'], '2026-11-12', 'en')).toBe('Nov 21–22');
    // The text's own date lead is dropped (shown on the date line), keeping 前后 for that line.
    expect(windowBody('可留意本月21、22号前后，若关键条件和答复已核实，可留意本轮通过结果。')).toEqual({ around: true, text: '若关键条件和答复已核实，可留意本轮通过结果。' });
    expect(windowBody('可留意本月21、22号，本轮面试补证后，通过结果较易明朗。')).toEqual({ around: false, text: '本轮面试补证后，通过结果较易明朗。' });
    expect(windowBody('留意本月12、13号前后，可能遇到较难承接的追问。')).toEqual({ around: true, text: '可能遇到较难承接的追问。' });
    expect(windowBody('收尾时留意对方答复。')).toEqual({ around: false, text: '收尾时留意对方答复。' });
    expect(windowBody('可留意本月22号前后，中段较易发现遗漏，属凶应。先检查漏看的条件。')).toEqual({ around: true, text: '中段较易发现遗漏。先检查漏看的条件。' });
  });

  it('reports a library it cannot read as unavailable, not as a 断语', async () => {
    const broken = { getContent: async () => Promise.reject(new Error('offline')) };
    const errors = console.error;
    console.error = () => {};
    try {
      expect(await judgmentFor(broken as never, questionById(INTERVIEW)!, WELL)).toEqual({ state: 'missing', season: 'winter', reason: 'unavailable' });
    } finally {
      console.error = errors;
    }
  });

  it('reckons from the civil day whose 干支 is the cast’s (子时 may start the next day)', () => {
    expect(castingDateOf('2026-11-11T09:00', '己丑')).toBe('2026-11-11');
    expect(castingDateOf('2026-11-10T23:30', '己丑')).toBe('2026-11-11');
    expect(castingDateOf('2026-11-11T09:00', '甲子')).toBeNull();
    expect(seasonOf('亥')).toBe('winter');
    expect(seasonOf('辰')).toBe('earth');
  });
});

describe('cast, reading and 问事录', () => {
  const form = (o: Partial<EntryForm> = {}): EntryForm => ({ ...EMPTY_FORM, questionId: INTERVIEW, topicId: 'career', domainId: 'domain-09', ...o });
  const opts = (now: Date) => ({ lang: 'zh' as const, timeZone: 'Asia/Shanghai', calendarPolicy: {}, now });

  it('面试日期 (2026-12-04): kept with the cast, and the dates to watch count from the day after it', async () => {
    const { library, product } = await testKnowledge();
    const now = new Date('2026-12-20T09:00:00+08:00');
    // A day already passed (or the casting day) is an interview that is over: not kept.
    expect(castRequest(form({ eventDate: '2026-12-20' }), opts(now)).eventDate).toBeUndefined();
    expect(castRequest(form({ eventDate: '2027-01-08' }), opts(now)).eventDate).toBe('2027-01-08');
    // Only the interview question asks it.
    expect(castRequest(form({ questionId: 'career.promotion-pay', eventDate: '2027-01-08' }), opts(now)).eventDate).toBeUndefined();
    const look = async (eventDate: string) => {
      const base = freezeCast(library, castRequest(form({ eventDate }), opts(now)), { castId: `c-${eventDate}`, now });
      expect(base.eventDate).toBe(eventDate || undefined);
      return (await judgmentFor(product, questionById(INTERVIEW)!, judgmentInput(base)!)) as ProductJudgment;
    };
    const later = await look('2027-01-08');
    const plain = await look('');
    expect(later.state).toBe('ready');
    const days = (j: ProductJudgment) => (j.timing?.windows ?? []).flatMap((w) => w.dates);
    expect(days(later).length).toBeGreaterThan(0);
    for (const d of days(later)) expect(d > '2027-01-08').toBe(true);
    for (const d of days(plain)) expect(d > plain.castingDate).toBe(true);
  });

  it('full ritual and 简洁问事 cast the same request and look up the same 断语', async () => {
    const { library, product } = await testKnowledge();
    const now = new Date('2026-12-20T09:00:00+08:00'); // 子月
    const cast = async (castId: string) => {
      const base = freezeCast(library, castRequest(form(), opts(now)), { castId, now });
      return withJudgment(base, await judgmentFor(product, questionById(INTERVIEW)!, judgmentInput(base)!));
    };
    const a = await cast('a');
    const b = await cast('b');
    expect([a.primaryId, a.movingLine, a.judgment]).toEqual([b.primaryId, b.movingLine, b.judgment]);
    expect(a.season).toBe('winter');
    let full = ritualReducer(INITIAL_RITUAL, { type: 'BEGIN', castId: a.castId });
    full = ritualReducer(full, { type: 'PHASE_DONE', phase: 'entering' });
    full = ritualReducer(full, { type: 'PHASE_DONE', phase: 'revealing' });
    const quick = ritualReducer(ritualReducer(INITIAL_RITUAL, { type: 'BEGIN', castId: a.castId }), { type: 'SKIP', castId: a.castId });
    expect([full.phase, full.castId]).toEqual(['reading', a.castId]);
    expect([quick.phase, quick.castId]).toEqual(['reading', a.castId]);
  });

  it('saves the question, the wording shown, time zone, method and the 断语 as given', async () => {
    const { library, product } = await testKnowledge();
    const base = freezeCast(library, { method: 'manual', manual: { primaryId: 48, movingLine: 5, monthBranch: '亥', dayGanzhi: '己丑' }, questionId: INTERVIEW, question: '这次面试能通过吗？', instant: new Date('2026-11-11T09:00:00+08:00'), timeZone: 'Asia/Shanghai' });
    // A manual (debug) cast has no wall clock: the 断语 is asked with the real day of the cast.
    const j = await judgmentFor(product, questionById(INTERVIEW)!, WELL);
    const rec = withJudgment(base, j);
    expect(() => withJudgment(rec, j)).toThrow(/already has/);
    expect(() => withJudgment({ ...base, primaryId: 1 }, j)).toThrow(/another question or chart/);
    const history = createHistory(memoryStore(), memoryStore());
    history.save(rec);
    const back = history.get(rec.castId)!;
    expect(back).toMatchObject({ questionId: INTERVIEW, subtypeId: 'career.interview', question: '这次面试能通过吗？', timeZone: 'Asia/Shanghai', topicId: 'career', domainId: 'domain-09' });
    expect(back.catalogVersion).toMatch(/^product-/);
    expect(back.judgment).toEqual(j);
    expect(back.snapshot?.judgmentVersion).toMatch(/^interview-pass-.+#career\.interview\.interview-pass\/48\/5\//);
    expect(chargesToday(back)).toBe(true);
    // For a catalog question the 体用 sentence is the structure alone, never an answer.
    expect(back.snapshot?.conclusion).not.toMatch(/面试/);
    render(<RecordDetail record={back} journal={createJournal(memoryStore())} t={STRINGS.zh} onOpen={() => {}} onBack={() => {}} onChanged={() => {}} />);
    // Which month's text it is stays internal (计算说明), not in the record.
    expect(screen.getByText('起卦时所得，原样保存')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/月令写定/);
    // Internal ids and versions stay in the record, never on screen.
    expect(document.body.textContent).not.toMatch(/interview-pass|career\./);
    expect(screen.getByText((j as ProductJudgment).short)).toBeTruthy();
  });

  it('求职录用: cast as the entry, it reads the interview 断语 for the chart, month and day, with no 旬空', async () => {
    const { library, product } = await testKnowledge();
    const base = freezeCast(library, { method: 'manual', manual: { primaryId: 48, movingLine: 5, monthBranch: '亥', dayGanzhi: '己丑' }, questionId: JOB, instant: new Date('2026-11-11T09:00:00+08:00'), timeZone: 'Asia/Shanghai' });
    // The entry is the question: it is saved and shown as 求职录用.
    expect(base).toMatchObject({ questionId: JOB, subtypeId: JOB, question: '求职录用', domainId: 'domain-09', topicId: 'career' });
    // Shown as the question the entry asks, as the 卦笺 shows it (走查 2026-12-04: 问事录 said 求职录用).
    expect(shownQuestion(JOB, '求职录用', 'zh')).toBe('这次面试能通过吗？');
    expect(shownQuestion(INTERVIEW, '这次面试能通过吗？', 'zh')).toBe('这次面试能通过吗？');
    const j = (await judgmentFor(product, questionById(JOB)!, { ...WELL, questionId: JOB })) as ProductJudgment;
    const written = (await judgmentFor(product, questionById(INTERVIEW)!, WELL)) as ProductJudgment;
    expect(j).toMatchObject({ state: 'ready', questionId: JOB, contentQuestionId: INTERVIEW, primaryId: 48, movingLine: 5 });
    expect([j.title, j.short, j.paragraphs, j.timing]).toEqual([written.title, written.short, written.paragraphs, written.timing]);
    // The classical method has no 空亡: the base 断语 is read and nothing speaks of it.
    expect([j.short, ...j.paragraphs, ...j.calculation].join()).not.toMatch(/空亡|旬空/);
    const rec = withJudgment(base, j);
    expect(rec.judgment).toEqual(j);
    expect(chargesToday(rec)).toBe(true);
  });

  it('晋升加薪 reads the published promotion 断语 and preserves the shared display', async () => {
    const { product } = await testKnowledge();
    const at = (primaryId: number) => judgmentFor(product, questionById('career.promotion-pay')!, { ...WELL, questionId: 'career.promotion-pay', primaryId, movingLine: 1 });
    // promotion-pay-3.0.0：乾初九五个月令皆无期，取坤初九亥月（有日级窗口）验显示。
    expect(await at(1)).toMatchObject({ state: 'ready', questionId: 'career.promotion-pay', contentQuestionId: 'career.promotion-pay.promotion', primaryId: 1 });
    const reading = await at(2);
    if (reading.state !== 'ready') throw new Error('Expected the written promotion manuscript');
    expect(reading.timing?.windows.length || reading.timing?.phaseNotes?.length).toBeGreaterThan(0);
    expect(calculationGroups(reading.calculation, () => null).map(({group}) => group)).toEqual(['calendar','chart','bodyUse','timing']);
    const { library } = await testKnowledge();
    const chart = library.createReading({ primaryId: 2, movingLine: 1, domainId: 'domain-09', applyVoid: false });
    render(<ReadingView reading={chart} question="晋升加薪" questionId="career.promotion-pay" judgment={{ state: 'ready', judgment: reading, full: true }} onUnlock={() => {}} castTime="" t={STRINGS.zh} lang="zh" focus={null} saved={false} onPick={() => {}} onSave={() => {}} onClose={() => {}} />);
    expect([...document.querySelectorAll('.script-full .script-part h3')].slice(0,5).map(h => h.textContent)).toEqual(['开局','过程','结局','总断',STRINGS.zh.timingTitle]);
    expect(document.querySelector('.timing-when b')?.textContent).toMatch(/\d+日/);
    const calculation = document.querySelector('details.script-calc');
    expect(calculation?.querySelector('summary')?.textContent).toBe(STRINGS.zh.calcTitle);
    expect([...calculation!.querySelectorAll('.calc-label')].map(label => label.textContent)).toEqual(['历法','卦象','体用','取期']);
    cleanup();
    // From the stone's 「看详断」: the reading opens on the 详断, already unfolded (no second tap).
    render(<ReadingView reading={chart} question="晋升加薪" questionId="career.promotion-pay" judgment={{ state: 'ready', judgment: reading, full: true }} onUnlock={() => {}} castTime="" t={STRINGS.zh} lang="zh" focus={null} startAt="detail" saved={false} onPick={() => {}} onSave={() => {}} onClose={() => {}} />);
    expect((document.querySelector('details.read-layer.is-from-card') as HTMLDetailsElement).open).toBe(true);
    expect(screen.getByRole('button', { name: STRINGS.zh.detailClose })).toBeTruthy();
    // All 64 are written, the last batch (归妹 54 → 未济 64) included.
    for (const id of [48, 54, 60, 64]) expect(await at(id)).toMatchObject({ state: 'ready', questionId: 'career.promotion-pay', contentQuestionId: 'career.promotion-pay.promotion', primaryId: id });
    const unavailable = { getContent: async () => ({ predictionAllowed: false, status: 'pending-authoring' }) };
    expect(await judgmentFor(unavailable as never, questionById('career.promotion-pay')!, { ...WELL, questionId: 'career.promotion-pay' })).toMatchObject({ state: 'missing', reason: 'pending-authoring' });
  });

  it('an entry with nothing written is still cast, says so, and looks nothing up', async () => {
    let asked = 0;
    const product = {
      getContent: async () => {
        asked += 1;
        throw new Error('not to be asked');
      },
    };
    expect(await judgmentFor(product as never, questionById('wealth.investment')!, { ...WELL, questionId: 'wealth.investment' })).toEqual({ state: 'missing', season: 'winter', reason: 'pending-authoring' });
    expect(asked).toBe(0);
  });

  it('a cast made while its 断语 was being written is given it once written, for its own day', async () => {
    const knowledge = await testKnowledge();
    const base = freezeCast(knowledge.library, castRequest(form({ questionId: 'career.promotion-pay' }), opts(new Date('2026-12-20T09:00:00+08:00'))));
    const waiting = withJudgment(base, { state: 'missing', season: null, reason: 'pending-authoring' }) as CastRecord;
    const store = memoryStore();
    const history = createHistory(store);
    history.save(waiting);
    const written = await judgmentFor(knowledge.product, questionById('career.promotion-pay')!, judgmentInput(waiting)!);
    expect(written).toMatchObject({ state: 'ready', castingDate: waiting.localWallClock!.slice(0, 10) });
    history.fill(fillJudgment(waiting, written) as CastRecord);
    const kept = history.get(waiting.castId)!;
    expect(kept.judgment).toMatchObject({ state: 'ready', contentQuestionId: 'career.promotion-pay.promotion' });
    expect({ ...kept, judgment: null, snapshot: null }).toEqual({ ...waiting, judgment: null, snapshot: null });
    // A record that already has its 断语 is never rewritten.
    expect(() => fillJudgment(kept, written)).toThrow();
    history.fill({ ...kept, judgment: { ...written, title: 'x' } } as CastRecord);
    expect(history.get(waiting.castId)!.judgment).toMatchObject({ title: (written as ProductJudgment).title });
  });

  it('with no 断语: says so plainly, substitutes nothing, and is not charged', async () => {
    const knowledge = await testKnowledge();
    const base = freezeCast(knowledge.library, castRequest(form({ questionId: 'career.exams.credential' }), opts(new Date('2026-12-20T09:00:00+08:00'))));
    const rec = withJudgment(base, await judgmentFor(knowledge.product, questionById('career.exams.credential')!, judgmentInput(base)!));
    expect(rec.judgment).toMatchObject({ state: 'missing', reason: 'pending-authoring' });
    expect(chargesToday(rec)).toBe(false);
    const reading = knowledge.library.createReading({ primaryId: rec.primaryId, movingLine: rec.movingLine, domainId: rec.domainId });
    render(
      <ReadingView reading={reading} question={rec.question} questionId={rec.questionId} topicId={rec.topicId} snapshot={rec.snapshot} judgment={{ state: 'missing', reason: 'pending-authoring' }} onUnlock={() => {}} castTime="" t={STRINGS.zh} lang="zh" focus={null} saved={false} onPick={() => {}} onSave={() => {}} onClose={() => {}} />,
    );
    const brief = document.querySelector('.read-verdict')!;
    expect(within(brief as HTMLElement).getByRole('heading', { name: STRINGS.zh.scriptPending })).toBeTruthy();
    expect(brief.textContent).not.toContain(rec.snapshot!.headline);
    expect(screen.getByText(STRINGS.zh.structuralNote)).toBeTruthy();
    // Nor does the structure answer the question in its place.
    expect(document.body.textContent).not.toMatch(/就“这次能取得所报考的资格证吗？”而言/);
  });

  it('says why when a draft is under review or the method has no dating yet', async () => {
    const knowledge = await testKnowledge();
    const reading = knowledge.library.createReading({ primaryId: 48, movingLine: 5, domainId: 'domain-09' });
    const view = (reason: 'pending-review' | 'requires-context') =>
      render(<ReadingView reading={reading} question="" judgment={{ state: 'missing', reason }} onUnlock={() => {}} castTime="" t={STRINGS.zh} lang="zh" focus={null} saved={false} onPick={() => {}} onSave={() => {}} onClose={() => {}} />);
    view('pending-review');
    expect(screen.getByRole('heading', { name: STRINGS.zh.reviewPending })).toBeTruthy();
    cleanup();
    view('requires-context');
    expect(screen.getByRole('heading', { name: STRINGS.zh.contextPending })).toBeTruthy();
  });

  it('reads the full 断语: 简断, 开局/过程/结局/总断, 应期参考 apart, 计算说明 folded, its source', async () => {
    const knowledge = await testKnowledge();
    const j = (await judgmentFor(knowledge.product, questionById(INTERVIEW)!, WELL)) as ProductJudgment;
    const reading = knowledge.library.createReading({ primaryId: 48, movingLine: 5, domainId: 'domain-09' });
    const opened: string[] = [];
    render(
      <ReadingView reading={reading} question="这次面试能通过吗？" questionId={INTERVIEW} judgment={{ state: 'ready', judgment: j, full: true }} onUnlock={() => {}} onOpenSection={(t) => opened.push(t)} castTime="" t={STRINGS.zh} lang="zh" focus={null} saved={false} onPick={() => {}} onSave={() => {}} onClose={() => {}} />,
    );
    expect(screen.getByRole('heading', { name: j.title })).toBeTruthy();
    expect(screen.getByText(j.short)).toBeTruthy();
    for (const label of ['开局', '过程', '结局', '总断']) expect(screen.getByRole('heading', { name: label })).toBeTruthy();
    const timing = document.querySelector('.script-timing')!;
    expect(within(timing as HTMLElement).getByRole('heading', { name: STRINGS.zh.timingTitle })).toBeTruthy();
    expect(timing.querySelectorAll('.timing-list li')).toHaveLength(j.timing!.windows.length);
    expect(timing.textContent).toMatch(/吉|凶/);
    // Each window shows its dates once, first and on a line of their own; the text starts from its condition.
    const first = j.timing!.windows.find((w) => w.dates.length)!;
    expect(timing.querySelector('.timing-when b')!.textContent).toMatch(new RegExp(`^${windowDates(first.dates, j.castingDate, 'zh')}(前后)?$`));
    for (const p of timing.querySelectorAll('.timing-text')) expect(p.textContent).not.toMatch(/^可?留意(本月|下月|次月)?[\d、]+号/);
    const calc = document.querySelector('details.script-calc') as HTMLDetailsElement;
    expect(calc.open).toBe(false);
    // Folded, and in four labelled parts.
    expect([...calc.querySelectorAll('.calc-label')].map((l) => l.textContent)).toEqual(['历法', '卦象', '体用', '取期']);
    expect(calc.textContent).not.toMatch(/旬空|空亡/);
    expect(calc.textContent).toMatch(/亥月/);
    expect(document.body.textContent).not.toMatch(/interview-pass|trigram-void|mh-\d/);
    // The brief's button is named apart from the 详断 section it opens.
    expect(screen.getByRole('button', { name: STRINGS.zh.detailOpen })).toBeTruthy();
    // 专业依据 under a written 断语: the facts (stages, 体用 relations) but no rule-only verdict that
    // ignores 旺衰 (no 体用结构推演, no 当前有利 / 结局顺和, no good/bad colouring).
    expect(document.querySelector('details.read-judge-fold')).toBeNull();
    expect(document.querySelectorAll('.read-phrase').length).toBe(0);
    expect(document.querySelectorAll('.read-stage.tone-plain').length).toBe(3);
    expect([...document.querySelectorAll('.read-stage .read-stage-word')].map((w) => w.textContent)).toEqual(['目前', '经过', '结果']);
    fireEvent.click(screen.getByRole('button', { name: '《梅花易数·求名占第九》 ↗' }));
    expect(opened).toEqual(['求名占第九']);
  });

  it('locks the 详断 for a free reader, but shows the 简断', async () => {
    const knowledge = await testKnowledge();
    const j = (await judgmentFor(knowledge.product, questionById(INTERVIEW)!, WELL)) as ProductJudgment;
    const reading = knowledge.library.createReading({ primaryId: 48, movingLine: 5, domainId: 'domain-09' });
    render(<ReadingView reading={reading} question="" questionId={INTERVIEW} judgment={{ state: 'ready', judgment: j, full: false }} onUnlock={() => {}} castTime="" t={STRINGS.zh} lang="zh" focus={null} saved={false} onPick={() => {}} onSave={() => {}} onClose={() => {}} />);
    expect(screen.getByText(j.short)).toBeTruthy();
    expect(document.querySelector('.script-full')).toBeNull();
    expect(screen.getByText(STRINGS.zh.judgmentLocked)).toBeTruthy();
  });

  it('keeps older free-written records as their own kind, never matched to a fixed question', async () => {
    const { library } = await testKnowledge();
    const old = freezeCast(library, { method: 'manual', manual: { primaryId: 34, movingLine: 1 }, instant: new Date(), timeZone: 'UTC', question: '我能拿到 Amazon 的工作吗？', domainId: 'domain-09', topicId: 'career' });
    expect(recordKind(old)).toBe('legacy-free-text');
    expect(old.questionId).toBeUndefined();
    expect(old.judgment).toBeUndefined();
    expect(judgmentInput(old)).toBeNull();
    expect(sameMatterCandidate([old], INTERVIEW)).toBeNull();
    render(<RecordDetail record={old} journal={createJournal(memoryStore())} t={STRINGS.zh} onOpen={() => {}} onBack={() => {}} onChanged={() => {}} />);
    expect(screen.getByText('「我能拿到 Amazon 的工作吗？」')).toBeTruthy();
    expect(screen.getByText(STRINGS.zh.legacyRecord)).toBeTruthy();
  });

  it('refuses an unknown question instead of guessing', async () => {
    const { library } = await testKnowledge();
    expect(() => freezeCast(library, castRequest(form({ questionId: 'career.made_up' }), opts(new Date())))).toThrow(/Unknown question/);
    // Ids from before the formal catalog are not cast any more.
    expect(() => freezeCast(library, castRequest(form({ questionId: 'career.job_interview.pass' }), opts(new Date())))).toThrow(/Unknown question/);
    expect(entryProblem(form({ questionId: null }))).toBe('question');
  });
});
