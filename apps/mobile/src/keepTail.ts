// 段尾不剩一个字：把每段最后两个字用 U+2060（不可见、不换行）连起来。
// Chrome 用 text-wrap: pretty 就够了；Safari 的 pretty 会整段重排、右边空一截（见 site.css），只能这样补。
// 只改文字节点的内容（不拆节点），React 之后改写也只是覆盖掉；重复调用不会再加。官网 site/public 的静态页内联了同一段。
const WORD = /[^\s，。、；：！？）」』》”’.,;:!?)]/; // 只有标点的文字节点（如链接后的「。」）跳过，往前找
export const TAIL = /([^\s⁠])([㐀-鿿豈-﫿][\s，。、；：！？）」』》”’.,;:!?)]*)$/;

export function keepTail(root: ParentNode) {
  root.querySelectorAll('p, li, dd, summary, figcaption, span, b').forEach((el) => {
    if ((el.textContent ?? '').trim().length < 3) return; // 两个字的（品牌「问卦」、按钮「黄历」）不碰
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let last: Text | null = null;
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (WORD.test((n as Text).data)) last = n as Text;
    if (last && TAIL.test(last.data)) last.data = last.data.replace(TAIL, '$1⁠$2');
  });
}
