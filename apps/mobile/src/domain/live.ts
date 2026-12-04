/**
 * 已上线的问项（2026-12-04 用户：「现在写好的，要接入的是这些，都在 monthly-preview」——面试通过、跳槽去留、
 * 晋升、职场情况、确定关系、复合、新桃花、表白、婚后生活、财运、宠物找回、失联寻人，每项 64 卦 4,608 篇）。
 * 不在这里的问项即使有旧稿，也只标「即将上线」，点不了（「没上线的不能点，后面写好一个一个更新就行」）；
 * 2026-12-04 用户：上架只用这十一项，财运（wealth-fortune）稿虽写好但问题多，先不上。
 * 同日又定：失联寻人（missing-contact）先下架，作者逐篇再弄；上架十项，每项都经用户本人逐篇审定。
 * 服务器（server/reading.ts）同样不给它们断语。上线一项：把它的问项 id 加进来。
 */
export const LIVE_QUESTIONS: ReadonlySet<string> = new Set([
  'career.interview.interview-pass',
  'career.job-change.decision',
  'career.promotion-pay.promotion',
  'career.job-stability.layoff',
  'relationships.developing.relationship',
  'relationships.reconciliation.reconcile',
  'relationships.new-partner.opportunity',
  'relationships.confession.decision',
  'relationships.married-life.continuation',
  'search.pets.recovery',
]);
