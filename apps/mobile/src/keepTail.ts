// 段尾不剩一个字：把每段最后两个字用 U+2060（不可见、不换行）连起来。
// Chrome 用 text-wrap: pretty 就够了；Safari 的 pretty 会整段重排、右边空一截（见 site.css），只能这样补。
// 只改文字节点的内容（不拆节点），React 之后改写也只是覆盖掉；重复调用不会再加。官网 site/public 的静态页内联了同一段。
const WORD = /[^\s，。、；：！？）」』》”’.,;:!?)]/; // 只有标点的文字节点（如链接后的「。」）跳过，往前找
export const TAIL = /([^\s⁠])([㐀-鿿豈-﫿][\s，。、；：！？）」』》”’.,;:!?)]*)$/;

/** 常用的词不拆在两行（浏览器按字断行，会断成「古｜籍」）。词表与静态页内联的那份一致，见 tests/site-pages.test.ts。 */
export const WORDS = '告诉 严谨 陆续 我们 没有 推荐 推出 订阅 取消 账号 古籍 古书 古法 原书 原文 起卦 断语 应期 问卦 黄历 梅花 登录 退款 付款 扣款 电脑 手机 网页 日子 时辰 宜忌 会员 产品 免费 试用 服务 删除 保存 资料 设备 隐私 出处 依据 浏览器 服务器 验证码 找不到 日课单 美元 北京 住宅 不顺 好日子 对错 情况 遇到 对照 卦例 月令 公开 一篇 自己 复合 香火 当天 提醒 起名 合婚 方位';
/** 「我的账号」这类按钮名整个不拆，照着找才认得出。 */
const SPLIT = new RegExp(`「[㐀-鿿]{2,7}」|${WORDS.split(' ').join('|')}`, 'g');

const HAN = /[㐀-鿿]/;
/** 标题整词不拆行（「和好」「试用期」「科目二」）：用浏览器自带的分词；分词切碎的几个词在这里补。 */
const TITLE = /转正|升职|竞聘|竞上|入职|及格|试用期|科目[一二三四]|脱单|和好吗?|拉黑|降薪|复试|初试|录取|教资|中考|专升本|考研|不顺|忽悠|到岗|心仪|不一样|怎么样|这两天|这份|这家|吵架|分手|[㐀-鿿]吗/g;
const words = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('zh', { granularity: 'word' }) : null;
export const wholeWords = (s: string) => {
  const cut = new Set(words ? [...words.segment(s)].map((x) => x.index) : [...s].map((_, i) => i));
  for (const m of s.matchAll(TITLE)) for (let i = 1; i < m[0].length; i++) cut.delete(m.index + i);
  return [...s].length !== s.length ? s : [...s].map((c, i) => (i && !cut.has(i) && HAN.test(c) && HAN.test(s[i - 1]) ? `\u2060${c}` : c)).join('');
};

export function keepTail(root: ParentNode) {
  root.querySelectorAll('.pcase h3, summary').forEach((el) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) if (!n.data.includes('\u2060')) { const w = wholeWords(n.data); if (w !== n.data) n.data = w; }
  });
  root.querySelectorAll('p, li, dd, figcaption').forEach((el) => {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
      if (n.parentElement?.closest('a, button')) continue; // 链接、按钮的名字保持原样，读屏和查找都认它
      const joined = n.data.replace(SPLIT, (w) => [...w].join('\u2060'));
      const whole = joined.replace(/(\d) (?=[天美小例部年月日篇项字个条位件问段])|(第|每[天月年]|免费查|免费试) (?=\d)/g, '$1$2\u00a0'); // 「7 天」「每月 5.99 美元」数字不和前后拆开
      if (whole !== n.data) n.data = whole;
    }
  });
  root.querySelectorAll('p, li, dd, summary, figcaption, span, b').forEach((el) => {
    if ((el.textContent ?? '').trim().length < 3) return; // 两个字的（品牌「问卦」、按钮「黄历」）不碰
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let last: Text | null = null;
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (WORD.test((n as Text).data)) last = n as Text;
    if (last && TAIL.test(last.data)) last.data = last.data.replace(TAIL, '$1⁠$2');
  });
}
