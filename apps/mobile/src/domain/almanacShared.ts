/**
 * 黄历在前端与服务器共用的名目（2026-12-03 用户定：黄历推算全部挪到服务器）。
 * 这里只有事项名、生肖与出处，没有任何择日规则；规则与原文在 server/yuxiaji.ts，只在服务器上运行。
 */
export const YUXIAJI_SOURCE = { title: '许真君《玉匣记》', url: 'https://zh.wikisource.org/zh-hans/%E7%8E%89%E5%8C%A3%E8%A8%98' };

export type EventId = 'chuxing' | 'kaiye' | 'qiyue' | 'banjia' | 'maifang' | 'dongtu' | 'shangren' | 'ruxue' | 'kaoshi' | 'shoucai' | 'anchuang' | 'caiyi' | 'qifu' | 'jiaqu';

/** 可择的事，按页面上的次序。 */
export const EVENT_LIST: { id: EventId; label: string }[] = [
  { id: 'jiaqu', label: '婚嫁' },
  { id: 'chuxing', label: '出行远行' },
  { id: 'kaiye', label: '开业开张' },
  { id: 'qiyue', label: '签约交易' },
  { id: 'banjia', label: '搬家入宅' },
  { id: 'maifang', label: '买房置产' },
  { id: 'dongtu', label: '动土装修' },
  { id: 'shangren', label: '上任入职' },
  { id: 'ruxue', label: '入学拜师' },
  { id: 'kaoshi', label: '应试赴考' },
  { id: 'shoucai', label: '收账纳财' },
  { id: 'anchuang', label: '安床' },
  { id: 'caiyi', label: '裁衣做衣' },
  { id: 'qifu', label: '祈福还愿' },
];

const ZHI = [...'子丑寅卯辰巳午未申酉戌亥'];
const ANIMAL = [...'鼠牛虎兔龙蛇马羊猴鸡狗猪'];
export const ZODIAC = ZHI.map((zhi, i) => ({ zhi, animal: ANIMAL[i] }));

export interface Couple {
  /** 女方、男方生肖（地支）。 */
  bride: string;
  groom: string;
}

export type Level = '上吉' | '吉' | '忌';

const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// ---------------------------------------------------------------- 服务器答复的格式（/api/almanac）

/** 撕页：一天的宜忌（免费）。 */
export interface AlmanacLeafData {
  date: string;
  ganzhi: string;
  jianchu: string;
  lunarLabel: string;
  festival: string;
  jieqi: string;
  yearGanzhi: string;
  monthGanzhi: string;
  yearAnimal: string;
  chong: string;
  chongGanzhi: string;
  sha: string;
  /** 黄道 / 黑道 / 可用 / 不宜。 */
  huangHei: string;
  xiu: string;
  star: string;
  pengzu: string;
  yi: string[];
  ji: string[];
}

/** 月历一格（免费）：农历或节日、黄道与百事忌两种小点。 */
export interface AlmanacCellData {
  date: string;
  sub: string;
  subKind: '' | 'fest' | 'jq' | 'month';
  huangdao: boolean;
  baishi: boolean;
}

/** 选一件事时一天的判语（会员）。 */
export interface AlmanacJudgedData {
  date: string;
  level: Level;
  reasons: string[];
  cautions: string[];
  ji: string[];
  lunarLabel: string;
  ganzhi: string;
  jianchu: string;
}

/** 依据一行（会员）。 */
export interface AlmanacBasisRow {
  k: string;
  v: string;
  tag?: [string, boolean];
  q?: string;
  src?: string;
}

export type AlmanacRequest =
  | { kind: 'event'; month: string; event: EventId; couple?: Couple }
  | { kind: 'basis'; date: string; event?: EventId; couple?: Couple };

export interface AlmanacEventAnswer {
  days: AlmanacJudgedData[];
  /** 本月没有吉日时，往后一年里最近的一天。 */
  nextGood: string | null;
  /** 婚嫁：当年禁婚年提醒。 */
  yearWarn: string[];
}

export interface AlmanacBasisAnswer {
  rows: AlmanacBasisRow[];
  judged: AlmanacJudgedData | null;
}
