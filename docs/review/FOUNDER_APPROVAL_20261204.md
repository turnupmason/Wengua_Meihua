# 上架十项的用户逐篇审定（2026-12-04）

用户（Wengua Labs LLC 创始人）2026-12-04 明确：上架问项的断语「我一个一个过了的，这些就是我批准的」。此前交付说明里的「真人专业审核还没做」不再适用于下列十项：

| 问项 | 稿源 |
| --- | --- |
| career.interview.interview-pass | monthly-preview |
| career.job-change.decision | monthly-preview |
| career.promotion-pay.promotion | monthly-preview |
| career.job-stability.layoff | monthly-preview |
| relationships.developing.relationship | monthly-preview |
| relationships.reconciliation.reconcile | monthly-preview |
| relationships.new-partner.opportunity | monthly-preview |
| relationships.confession.decision | monthly-preview |
| relationships.married-life.continuation | monthly-preview |
| search.pets.recovery | monthly-preview |

- 范围：只限 `apps/mobile/src/domain/live.ts` 的 `LIVE_QUESTIONS` 当前十项、当前上线版本的逐月稿。
- 下架：`search.missing-contact.contact`（失联寻人），用户自己逐篇再弄；`wealth.*`（财运）稿有问题，不上。
- 对外说法：App Store 描述、官网与 App 内「专家审定」「逐篇人工审查」可保留，指的就是这次用户本人逐篇审定。
- 数据文件里各篇 `review.independentReview` 等字段不因本记录批量改写；以本记录为准，日后若要写回字段，须绑定逐篇摘要另做。
- 英文：断语英文为机器翻译（Google Cloud Translation，服务器 `server/translate.ts`），不在审定范围内；界面注明「Machine-translated」，可一键看中文原文。
