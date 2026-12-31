import { describe, expect, it } from 'vitest';
import { keepTail, wholeWords } from '../src/keepTail';

describe('keepTail', () => {
  it('joins the last two characters of a paragraph, once; skips short labels and Latin endings', () => {
    const box = document.createElement('div');
    box.innerHTML = [
      '<p>他说调动的事春节前是不行的</p>',
      '<p>别人怎么断与断错一并列出。」</p>',
      '<p>删除的范围见<a>隐私政策</a>。</p>',
      '<p>写信到 support@wengualabs.com</p>',
      '<b>问卦</b>',
      '<p>择日与易学古籍陆续推出，<a>看古籍</a>不收费</p>',
    ].join('');
    keepTail(box);
    keepTail(box);
    expect([...box.children].map((e) => e.textContent)).toEqual([
      '他说调动的事春节前是不行⁠的',
      '别人怎么断与断错一并列⁠出。」',
      '删\u2060除的范围见隐私政⁠策。',
      '写信到 support@wengualabs.com',
      '问卦',
      '择日与易学古\u2060籍陆\u2060续推\u2060出，看古籍不收\u2060费', // 常用词不拆两行；链接的名字不动
    ]);
  });
  it('标题里的词不拆在两行（第十九轮盲审：和／好吗、试／用期、科／目二）', () => {
    const whole = (t: string, w: string) => wholeWords(t).includes([...w].join('\u2060'));
    for (const [t, w] of [['跟对象还能和好吗', '和好'], ['试用期将满', '试用期'], ['科目二考试能否一把过', '科目二'], ['能否转正', '转正'], ['面试结果如何', '如何'], ['这周去找她提复合', '复合']]) expect(whole(t, w), t).toBe(true);
    expect(wholeWords('还能和好吗（能不能复合）')).toContain('和\u2060好\u2060吗');
    expect(wholeWords('跟对象还能和好吗')).not.toContain('能\u2060和');
  });
});
