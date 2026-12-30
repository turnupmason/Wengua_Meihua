import { describe, expect, it } from 'vitest';
import { keepTail } from '../src/keepTail';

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
});
