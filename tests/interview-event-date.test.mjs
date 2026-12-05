// 面试日期（用户 2026-12-04 定）：应期从面试那天之后算起；原书取哪一种日子不变，只是起点放在面试之后。
// 面试问项不算起卦当天，每条只给头一天，紧挨的第二天才一起写（与阅读页 displayTiming 同规则）。
import test from 'node:test';
import assert from 'node:assert/strict';
import {createProductRepository, findUpcomingCivilDayMatches, getCivilDay, loadLibrary} from '../src/index.js';

test('findUpcomingCivilDayMatches: after moves the start, the day kind stays', () => {
  const plain = findUpcomingCivilDayMatches({castingDate: '2027-02-12', branches: ['寅', '卯']});
  assert.ok(plain.matches.length);
  const later = findUpcomingCivilDayMatches({castingDate: '2027-02-12', branches: ['寅', '卯'], after: '2027-02-20'});
  assert.ok(later.matches.length);
  for (const m of later.matches) {
    assert.ok(m.date > '2027-02-20');
    assert.ok(['寅', '卯'].includes(getCivilDay(m.date).dayBranch));
  }
  // An interview after the month's last candidate: the next month is searched.
  const far = findUpcomingCivilDayMatches({castingDate: '2027-02-12', branches: ['寅'], after: '2027-03-28'});
  assert.ok(far.matches.every(m => m.date > '2027-03-28'));
  assert.throws(() => findUpcomingCivilDayMatches({castingDate: '2027-02-12', branches: ['寅'], after: '2027-02-11'}), RangeError);
});

test('interview 应期: no casting day, first day only (plus the very next), from after the interview when given', async () => {
  const library = await loadLibrary();
  const product = createProductRepository({library});
  const base = {questionId: 'career.interview.interview-pass', primaryId: 11, movingLine: 1, monthBranch: '寅', castingDate: '2027-02-12',
    timingScale: 'day', timingContext: {castingMethod: 'pre-heaven', periodMethod: 'element-qi'}};
  const check = (windows, after) => {
    assert.ok(windows.length);
    for (const w of windows) {
      const ds = w.displayedDates;
      assert.ok(ds.length >= 1 && ds.length <= 2);
      assert.ok(ds.every(d => d > after));
      if (ds.length === 2) assert.equal(Date.parse(ds[1]) - Date.parse(ds[0]), 864e5);
    }
  };
  const plain = await product.getContent(base);
  assert.equal(plain.status, 'ready');
  check(plain.timingSection.windows, base.castingDate);
  for (const eventDate of ['2027-02-20', '2027-03-30']) {
    const r = await product.getContent({...base, eventDate});
    check(r.timingSection.windows, eventDate);
  }
  // An interview day not after the cast changes nothing.
  const same = await product.getContent({...base, eventDate: '2027-02-12'});
  assert.deepEqual(same.timingSection.windows.map(w => w.displayedDates), plain.timingSection.windows.map(w => w.displayedDates));
});
