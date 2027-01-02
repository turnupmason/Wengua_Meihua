import type { WelcomePage } from '../ui/WebWelcome';

/** 官网三页各自的标题、描述与分享文字；scripts/prerender-site.mjs 写进各页的 HTML，站内换页时 WebWelcome 换标题。 */
export const SITE_META: Record<WelcomePage, { path: string; title: string; share: string; description: string }> = {
  home: {
    path: '/',
    title: '问卦：挑个好日子，也告诉你为什么好｜Wengua Labs',
    share: '挑个好日子，也告诉你为什么好｜问卦',
    description: '搬家、领证、开业、面试，选一件事，看哪天好。八部择日书一起看，说法不一的也都列出来。没有广告，不用登录。',
  },
  about: {
    path: '/about',
    title: '关于我们：整理古籍，做有出处的易学应用｜Wengua Labs',
    share: '整理古籍，做有出处的易学应用｜Wengua Labs',
    description: 'Wengua Labs 一部一部整理古籍，做成普通人用得上的工具。靠会员订阅，不接广告，不卖数据。',
  },
  welcome: {
    path: '/meihua',
    title: '问卦•梅花易数：问一件事，起一卦，明白为什么这么断（即将上线）',
    share: '问卦•梅花易数：问一件事，起一卦，明白为什么这么断',
    description: '按《梅花易数》古法起卦，断语有出处，哪天应验也写到具体日子。网上公开的卦例逐一对照，断错的也列出来。即将上线。',
  },
};
