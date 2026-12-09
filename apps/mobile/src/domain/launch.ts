/**
 * 梅花易数总开关（2026-12-09 创始人：「梅花易数的断语还需要修改，这个弄成即将上线，把梅花易数的问卦窗口不开放，
 * 弄完黄历，慢慢我再弄梅花易数。」）。
 *
 * false：官网（公司主页、/meihua）与 App（网页与 iPhone 同一套代码）里的问卦入口都改成「即将上线」，不能起卦；
 * 登录、账号、会员、隐私、条款、帮助、问事录（只读）、藏经阁、黄历照常。
 * 重新开放：改成 true 即可。服务器接口（server/）不看这个开关；静态页读不到它，重新开放时另改：
 * site/public/company.html、privacy.html、support.html、terms.html 与 apps/mobile/public/legal/privacy.html 顶栏和正文里
 * 原来的「开始问卦」「在网页上问一卦」（grep「即将上线」「打开黄历」可找到）。
 */
export const MEIHUA_OPEN = false;
