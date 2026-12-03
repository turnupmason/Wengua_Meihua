/**
 * 玉匣记择日（2026-12-03，用户定：加入玉匣记，让人每天都用；婚嫁择日要放；符咒、医药、缠足纳婢等不收）。
 *
 * 原文：许真君《玉匣记》，维基文库 https://zh.wikisource.org/zh-hans/玉匣記 （用户提供全文）。
 * 本文件只收择日所需的篇目：每条规则旁附原文（照录，含原本笔误；干支表在解析时校正「已→己、末→未、戍→戌」
 * 并丢弃不成立的干支）。日历事实（日干支、节气月建、农历日、建除、二十八宿、节气）取自 lunar-javascript。
 *
 * 月份：凡按月论的（建除、天德月德、九星、应试逐月、行嫁大利月）一律按节气月（月建：寅为正月）；
 * 杨公忌、月忌、长短星、四不祥按农历日。
 */
import { Solar } from 'lunar-javascript';

export const YUXIAJI_SOURCE = { title: '许真君《玉匣记》', url: 'https://zh.wikisource.org/zh-hans/%E7%8E%89%E5%8C%A3%E8%A8%98' };

const GAN = [...'甲乙丙丁戊己庚辛壬癸'];
const ZHI = [...'子丑寅卯辰巳午未申酉戌亥'];
const JIAZI = Array.from({ length: 60 }, (_, i) => GAN[i % 10] + ZHI[i % 12]);
const ANIMAL: Record<string, string> = { 子: '鼠', 丑: '牛', 寅: '虎', 卯: '兔', 辰: '龙', 巳: '蛇', 午: '马', 未: '羊', 申: '猴', 酉: '鸡', 戌: '狗', 亥: '猪' };
export const ZODIAC = ZHI.map((z) => ({ zhi: z, animal: ANIMAL[z] }));
const MONTH_CN = ['', '正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];

/** 原文干支串 → 成立的六十甲子（校正常见笔误，丢弃不成立的）。 */
function ganzhiList(text: string): Set<string> {
  const fixed = text.replace(/已(?=[子丑寅卯辰巳午未申酉戌亥])/g, '己').replace(/末/g, '未').replace(/戍/g, '戌');
  const out = new Set<string>();
  for (const m of fixed.matchAll(/[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]/g)) if (JIAZI.includes(m[0])) out.add(m[0]);
  return out;
}

// ---------------------------------------------------------------- 日历事实

export interface DayFacts {
  date: string; // YYYY-MM-DD
  ganzhi: string;
  gan: string;
  zhi: string;
  /** 节气月建（寅…丑）与月序（寅=1）。 */
  monthZhi: string;
  monthNo: number;
  yearGan: string;
  yearZhi: string;
  lunarMonth: number; // 闰月为负
  lunarDay: number;
  lunarLabel: string;
  /** 日历格里显示的农历：初一写月名，其余写日。 */
  lunarDayLabel: string;
  jianchu: string;
  xiu: string;
  /** 次日为二分二至（四离）或四立（四绝）。 */
  siLiJue: string | null;
  /** 当日交节气（如「冬至」），否则空。 */
  jieqi: string;
  /** 传统节日（春节、端午、中秋、除夕等）与元旦，否则空。 */
  festival: string;
  /** 年、月干支（年以立春、月以节气为界）与年生肖。 */
  yearGanzhi: string;
  monthGanzhi: string;
  yearAnimal: string;
  /** 冲煞：本日日支所冲的生肖（附冲日干支），煞方。 */
  chong: string;
  chongGanzhi: string;
  sha: string;
}

const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function dayFacts(date: string): DayFacts {
  const [y, m, d] = date.split('-').map(Number);
  const solar = Solar.fromYmd(y, m, d);
  const l = solar.getLunar();
  const ganzhi = l.getDayInGanZhi();
  const monthZhi = l.getMonthZhiExact();
  const next = solar.next(1).getLunar().getJieQi();
  const siLiJue = ['春分', '秋分', '夏至', '冬至'].includes(next) ? `四离日（明日${next}）` : ['立春', '立夏', '立秋', '立冬'].includes(next) ? `四绝日（明日${next}）` : null;
  return {
    date,
    ganzhi,
    gan: ganzhi[0],
    zhi: ganzhi[1],
    monthZhi,
    monthNo: ((ZHI.indexOf(monthZhi) - 2 + 12) % 12) + 1,
    yearGan: l.getYearGanExact(),
    yearZhi: l.getYearZhiExact(),
    lunarMonth: l.getMonth(),
    lunarDay: l.getDay(),
    lunarLabel: `${l.getMonth() < 0 ? '闰' : ''}${l.getMonthInChinese()}月${l.getDayInChinese()}`,
    lunarDayLabel: l.getDay() === 1 ? `${l.getMonth() < 0 ? '闰' : ''}${l.getMonthInChinese()}月` : l.getDayInChinese(),
    jianchu: l.getZhiXing(),
    xiu: l.getXiu(),
    siLiJue,
    jieqi: l.getJieQi(),
    festival: [...l.getFestivals(), ...solar.getFestivals().filter((x: string) => x === '元旦节').map(() => '元旦')][0] ?? '',
    yearGanzhi: l.getYearInGanZhiByLiChun(),
    monthGanzhi: l.getMonthInGanZhiExact(),
    yearAnimal: l.getYearShengXiaoByLiChun(),
    chong: l.getDayChongShengXiao(),
    chongGanzhi: l.getDayChongDesc().replace(/[()（）]/g, '').slice(0, 2),
    sha: l.getDaySha(),
  };
}

// ---------------------------------------------------------------- 通论

/** 黄黑道（以建除论）。 */
export function huangHei(jianchu: string): { label: '黄道' | '黑道' | '可用' | '不宜'; quote: string } {
  const quote = '建满平收黑，除危定执黄；成开皆可用，闭破不相当。';
  if ('除危定执'.includes(jianchu)) return { label: '黄道', quote };
  if ('建满平收'.includes(jianchu)) return { label: '黑道', quote };
  if ('成开'.includes(jianchu)) return { label: '可用', quote };
  return { label: '不宜', quote };
}

const PENGZU_GAN: Record<string, string> = {
  甲: '甲不开仓，财物耗亡', 乙: '乙不栽植，千株不长', 丙: '丙不修灶，必见火殃', 丁: '丁不剃头，头主生疮', 戊: '戊不受田，田主不祥',
  己: '己不破券，二主并亡', 庚: '庚不经络，织机虚张', 辛: '辛不合酱，主人不尝', 壬: '壬不决水，难更堤防', 癸: '癸不词讼，理弱敌强',
};
const PENGZU_ZHI: Record<string, string> = {
  子: '子不问卜，自惹灾殃', 丑: '丑不冠带，主不还乡', 寅: '寅不祭祀，鬼神不尝', 卯: '卯不穿井，泉水不香', 辰: '辰不哭泣，必主重丧', 巳: '巳不远行，财物伏藏',
  午: '午不苫盖，室主更张', 未: '未不服药，毒气入肠', 申: '申不安床，鬼祟入房', 酉: '酉不会客，宾主有伤', 戌: '戌不吃犬，作怪上床', 亥: '亥不嫁娶，必主分张',
};
const PENGZU_JIANCHU: Record<string, string> = {
  建: '建宜出行，不可开仓', 除: '除可服药，针灸亦良', 满: '满可肆市，服药遭殃', 平: '平可涂泥，安机吉昌', 定: '定宜进畜，入学名扬', 执: '执可捕捉，盗贼难藏',
  破: '破宜治病，必主安康', 危: '危可捕鱼，不利行船', 成: '成可入学，争讼不强', 收: '收宜纳财，却忌安葬', 开: '开可求治，针灸不祥', 闭: '闭不竖造，只许安康',
};
export const pengzu = (f: DayFacts) => ({ gan: PENGZU_GAN[f.gan], zhi: PENGZU_ZHI[f.zhi], jianchu: PENGZU_JIANCHU[f.jianchu] });

/** 二十八宿值日吉凶歌（造作、婚姻、埋葬、开门放水）。 */
export const XIU: Record<string, { name: string; luck: '吉' | '凶'; song: string }> = {
  角: { name: '角木蛟', luck: '吉', song: '角星造作主荣昌，外进田财及女郎；嫁取婚姻生贵子，文人及第见君王。惟有葬埋不可用，三年之后主瘟癀。' },
  亢: { name: '亢金龙', luck: '凶', song: '亢星造作长房当，十日之中主有殃；田地消磨官失职，投军定是虎狼伤。嫁娶婚姻用此日，儿孙新妇守空房。' },
  氐: { name: '氐土貉', luck: '凶', song: '氐星造作主灾凶，费尽田园仓库空；若是婚姻离别散，夜招浪子入房中。' },
  房: { name: '房日兔', luck: '吉', song: '房星造作田园进，血财牛马遍山冈；更招外处田庄宅，荣华富贵福寿康。嫁娶嫦娥归月殿，三年抱子至朝堂。' },
  心: { name: '心月狐', luck: '凶', song: '心星造作大为凶，更遭刑讼狱囚中；婚姻若是逢此日，子死儿亡泪满胸。' },
  尾: { name: '尾火虎', luck: '吉', song: '尾星造作得天恩，富贵荣华福寿宁；招财进宝置田地，和合婚姻贵子孙。' },
  箕: { name: '箕水豹', luck: '吉', song: '箕星造作主高强，岁岁年年大吉昌；开门放水招财谷，箧满金银谷满仓。' },
  斗: { name: '斗木獬', luck: '吉', song: '斗星造作主招财，文武官员位鼎台；田宅钱财千万进，旺财男女主和谐。' },
  牛: { name: '牛金牛', luck: '凶', song: '牛星造作主灾危，九横三灾不可推；家宅不安人口退，嫁娶婚姻皆自损。' },
  女: { name: '女土蝠', luck: '凶', song: '女星造作损婆娘，兄弟相嫌似虎狼；为事遭官财失散，开门放水全家散。' },
  虚: { name: '虚日鼠', luck: '凶', song: '虚星造作生灾殃，男女孤眠不一双；开门放水招灾祸，三三五五连年病。' },
  危: { name: '危月燕', luck: '凶', song: '危星不可造高堂，自吊遭刑见血光；开门放水遭刑杖，三年五载亦悲伤。' },
  室: { name: '室火猪', luck: '吉', song: '室星造作进田牛，儿孙代代近王侯；开门放水招财帛，和合婚姻生贵儿。' },
  壁: { name: '壁水貐', luck: '吉', song: '壁星造作进庄园，丝蚕大熟福滔天；婚姻吉利生贵子，早播名声著祖鞭。' },
  奎: { name: '奎木狼', luck: '凶', song: '奎星造作得祯祥，家下荣和大吉昌；若是埋葬阴卒死，开门放水招灾祸。' },
  娄: { name: '娄金狗', luck: '吉', song: '娄星竖柱起门庭，财旺家和事事兴；婚姻进益生贵子，玉帛金银箱满盈。' },
  胃: { name: '胃土雉', luck: '吉', song: '胃星造作事如何，富贵荣华喜气多；婚姻遇此家富贵，夫妇齐眉永保和。' },
  昴: { name: '昴日鸡', luck: '凶', song: '昴星造作进田牛，埋葬官灾不得休；婚姻不可逢此日，死别生离实可愁。' },
  毕: { name: '毕月乌', luck: '吉', song: '毕星造作主光前，买得田园有粟钱；婚姻若能逢此日，生得孩儿福寿全。' },
  觜: { name: '觜火猴', luck: '凶', song: '觜星造作有徒刑，三年必定主伶仃；家门田地皆退败，仓库金银化作尘。' },
  参: { name: '参水猿', luck: '吉', song: '参星造作旺人家，文星照耀大光华；开门放水加官职，婚姻许定遭刑克。' },
  井: { name: '井木犴', luck: '吉', song: '井星造作旺蚕田，金榜题名第一先；开门放水招财帛，儿孙兴旺有余钱。' },
  鬼: { name: '鬼金羊', luck: '凶', song: '鬼星起造卒人亡，堂前不见主人郎；开门放水须伤死，嫁娶夫妻不久长。' },
  柳: { name: '柳土獐', luck: '凶', song: '柳星造作主遭官，昼夜偷闲不暂安；开门放水招聋瞎，更有棒刑宜谨慎。' },
  星: { name: '星日马', luck: '凶', song: '星宿日好造新房，进职加官近帝王；不可埋葬并放水，生离死别无心恋。' },
  张: { name: '张月鹿', luck: '吉', song: '张星日好造龙轩，年年便见进庄园；开门放水招财帛，婚姻和合福绵绵。' },
  翼: { name: '翼火蛇', luck: '凶', song: '翼星不利架高堂，三年二载见瘟癀；婚姻此日不宜利，开门放水家须破。' },
  轸: { name: '轸水蚓', luck: '吉', song: '轸星临水造龙宫，代代为官受敕封；富贵荣华增福寿，婚姻龙子出龙宫。' },
};

/** 九星值日（金符经）。 */
const JIUXING = ['妖星', '惑星', '禾刀', '煞贡', '直星', '卜木', '角己', '人专', '立早'] as const;
type Star = (typeof JIUXING)[number];
const JIUXING_TEXT: Record<Star, { good: boolean; harms: string[]; text: string }> = {
  妖星: { good: false, harms: ['上官', '嫁娶', '起造', '开店', '移徙', '入宅'], text: '凡上官、嫁娶、起造、开店、移徙、入宅，犯此，一年之内，人口灾凶，官司，失盗，田宅退败。' },
  惑星: { good: false, harms: ['造作', '嫁娶', '移徙', '上官', '开店', '葬埋'], text: '凡造作、嫁娶、移徙、上官、开店、葬埋，犯此，一年之内，百事衰败。' },
  禾刀: { good: false, harms: ['上官', '造作', '起盖', '嫁娶', '移徙', '开店'], text: '凡上官、造作、起盖、嫁娶、移徙、开店，犯此，一年之内，主疾病、孝服、血光之灾。' },
  煞贡: { good: true, harms: [], text: '凡造作、起盖、嫁娶、移徙、上官、造桥、葬埋，遇此，三年之内，有官者禄位高迁，无官者田宅进益，所为多吉。' },
  直星: { good: true, harms: [], text: '凡上官、嫁娶、开店、修造、葬埋，遇此，三年之内，有吉庆事，庶人百事称心，生财致富。' },
  卜木: { good: false, harms: ['造作', '嫁娶', '移徙', '开店', '葬埋'], text: '凡造作、嫁娶、移徙、开店、葬埋，遇此，三年之内，主大惊，口舌，财物耗散，百事衰败。' },
  角己: { good: false, harms: ['造作', '嫁娶', '移徙', '开店', '葬埋', '上官'], text: '凡造作、嫁娶、移徙、开店、葬埋、上官，犯此，二年之内，主失盗之厄，家业退败之祸。' },
  人专: { good: true, harms: [], text: '凡造作、嫁娶、移徙、上官、入宅、开店、葬埋，遇此，三年之内，有官者升官，无官者所为吉庆，大发财谷。' },
  立早: { good: false, harms: ['造作', '嫁娶', '开店', '上官', '赴任', '修造'], text: '凡造作、嫁娶、开店、上官、赴任、修造，犯此，一年之内，人口散失，所为不利。' },
};
export function jiuxing(f: DayFacts) {
  const start = '寅巳申亥'.includes(f.monthZhi) ? 0 : '子卯午酉'.includes(f.monthZhi) ? 1 : 2;
  const star = JIUXING[(start + JIAZI.indexOf(f.ganzhi)) % 9];
  return { star, ...JIUXING_TEXT[star], note: '以上九星，惟煞贡、直星、人专三星能解诸凶，百事大吉。' };
}

/** 天德、月德、月德合（节气月）。 */
const TIANDE: Record<string, string> = { 寅: '丁', 卯: '申', 辰: '壬', 巳: '辛', 午: '亥', 未: '甲', 申: '癸', 酉: '寅', 戌: '丙', 亥: '乙', 子: '巳', 丑: '庚' };
const YUEDE: Record<string, string> = { 寅: '丙', 午: '丙', 戌: '丙', 亥: '甲', 卯: '甲', 未: '甲', 申: '壬', 子: '壬', 辰: '壬', 巳: '庚', 酉: '庚', 丑: '庚' };
const YUEDEHE: Record<string, string> = { 寅: '辛', 午: '辛', 戌: '辛', 亥: '己', 卯: '己', 未: '己', 申: '丁', 子: '丁', 辰: '丁', 巳: '乙', 酉: '乙', 丑: '乙' };
export function deShen(f: DayFacts): string[] {
  const out: string[] = [];
  const td = TIANDE[f.monthZhi];
  if (td === f.gan || td === f.zhi) out.push('天德');
  if (YUEDE[f.monthZhi] === f.gan) out.push('月德');
  if (YUEDEHE[f.monthZhi] === f.gan) out.push('月德合');
  return out;
}

/** 百事所忌：杨公忌、月忌、十恶大败、四离四绝、破日。 */
const YANGGONG: Record<number, number[]> = { 1: [13], 2: [11], 3: [9], 4: [7], 5: [5], 6: [2, 3], 7: [1, 29], 8: [27], 9: [25], 10: [23], 11: [21], 12: [19] };
const SHIE: Record<string, Record<number, string[]>> = {
  甲己: { 3: ['戊戌'], 7: ['癸亥'], 10: ['丙申'], 12: ['丁亥'] },
  乙庚: { 4: ['壬申'], 9: ['乙巳'] },
  丙辛: { 3: ['辛巳'], 9: ['庚辰'], 10: ['甲辰'] },
  戊癸: { 6: ['己丑'] },
  丁壬: {},
};
export interface Warning {
  name: string;
  quote: string;
}
export function baishiJi(f: DayFacts): Warning[] {
  const out: Warning[] = [];
  const lm = Math.abs(f.lunarMonth);
  if (YANGGONG[lm]?.includes(f.lunarDay))
    out.push({ name: '杨公忌日', quote: '神仙留下十三日，举动须防多损失。一切起造与兴工，不遭火盗定遭凶。婚姻嫁娶亦非宜，不得到头终不吉。（六月一本作初二，通行作初三，两日并忌。）' });
  if ([5, 14, 23].includes(f.lunarDay)) out.push({ name: '月忌日', quote: '初五十四二十三，年年月月在人间。百事忌。' });
  const group = Object.keys(SHIE).find((k) => k.includes(f.yearGan))!;
  if (SHIE[group][f.monthNo]?.includes(f.ganzhi)) out.push({ name: '十恶大败日', quote: '十干无禄……人依禄养生，禄空何以养命？所以谓「十恶大败」。百事忌。' });
  if (f.siLiJue) out.push({ name: f.siLiJue, quote: '四离日：春分、秋分、夏至、冬至，俱前一日；四绝日：立春、立夏、立秋、立冬，俱前一日。忌行军、出行、上官、赴任、嫁娶、进人口、迁移。' });
  if (f.jianchu === '破') out.push({ name: '月破（破日）', quote: '成开皆可用，闭破不相当。' });
  return out;
}

// ---------------------------------------------------------------- 各事

export type EventId = 'chuxing' | 'kaiye' | 'qiyue' | 'banjia' | 'maifang' | 'dongtu' | 'shangren' | 'ruxue' | 'kaoshi' | 'shoucai' | 'anchuang' | 'caiyi' | 'qifu' | 'jiaqu';

interface EventRule {
  id: EventId;
  label: string;
  section: string;
  list?: Set<string>;
  listQuote?: string;
  /** 宜建除（入其一为上吉）。 */
  yi?: string;
  /** 忌建除。 */
  ji?: string;
  /** 宜天德、月德。 */
  wantDe?: boolean;
  /** 九星所害之事名。 */
  star?: string[];
  /** 额外忌（返回理由）。 */
  extraJi?: (f: DayFacts) => string | null;
  /** 逐月吉日（应试）。 */
  byMonth?: Record<number, Set<string>>;
  /** 是否受「四离四绝」所忌。 */
  liJue?: boolean;
}

const LONG_SHORT: Record<number, number[]> = { 1: [7, 27], 2: [4, 19], 3: [1, 16], 4: [9, 25], 5: [15, 25], 6: [10, 20], 7: [8, 22], 8: [2, 5, 18, 19], 9: [3, 4, 16, 17], 10: [1, 14], 11: [12, 22], 12: [9, 25] };
const isLongShort = (f: DayFacts) => LONG_SHORT[Math.abs(f.lunarMonth)]?.includes(f.lunarDay) ?? false;

const EXAM = (text: string) => ganzhiList(text);

export const EVENTS: EventRule[] = [
  {
    id: 'chuxing', label: '出行远行', section: '出行通用吉日', liJue: true, ji: '闭破', yi: '满成开',
    list: ganzhiList('甲子，乙丑，丙寅，丁卯，庚午，辛未，甲戌，乙亥，丁丑，己卯，甲申，丙戌，庚寅，辛卯，甲午，庚子，辛丑，壬寅，癸卯，丙午，丁未，已酉，癸丑，甲寅，乙卯，庚申。'),
    listQuote: '甲子，乙丑，丙寅，丁卯，庚午，辛未，甲戌，乙亥，丁丑，己卯，甲申，丙戌，庚寅，辛卯，甲午，庚子，辛丑，壬寅，癸卯，丙午，丁未，己酉，癸丑，甲寅，乙卯，庚申。宜满、成、开日。',
    extraJi: (f) => (f.zhi === '巳' ? '彭祖百忌：巳不远行，财物伏藏' : f.zhi === '申' ? '四逆日：申不行' : null),
  },
  {
    id: 'kaiye', label: '开业开张', section: '开张店肆吉日', yi: '成满开', ji: '闭破', star: ['开店'],
    list: ganzhiList('甲子，乙丑，丙寅，己巳，庚午，辛未，甲戌，乙亥，丙子，乙卯，壬午，癸未，甲申，庚寅，辛卯，乙未，已亥，庚子，癸卯，丙午，壬子，甲寅，乙卯，己未，庚申，辛酉。'),
    listQuote: '与开仓、入仓、出宝、藏宝日同用，宜成、满、开日。甲子，乙丑，丙寅，己巳，庚午，辛未，甲戌，乙亥，丙子……己未，庚申，辛酉。',
  },
  {
    id: 'qiyue', label: '签约交易', section: '立契交易吉日', yi: '执成', ji: '破', wantDe: true,
    list: ganzhiList('辛未，丙子，丁丑，壬午，癸未，甲申，辛卯，乙未，壬辰，庚子，戊申，壬子，癸卯，丁未，乙未，甲寅，乙卯，辛酉。'),
    listQuote: '辛未，丙子，丁丑，壬午，癸未，甲申，辛卯，乙未，壬辰，庚子，戊申，壬子，癸卯，丁未，甲寅，乙卯，辛酉。宜天德、月德，执、成日。忌长、短星。',
    extraJi: (f) => (isLongShort(f) ? '长短星日：忌裁衣、纳财' : f.gan === '己' ? '彭祖百忌：己不破券，二主并亡' : null),
  },
  {
    id: 'banjia', label: '搬家入宅', section: '入宅移居吉日', ji: '破', star: ['移徙', '入宅'], liJue: true,
    list: ganzhiList('甲子，乙丑，丙寅，戊辰，庚午，丁丑，戊寅，乙酉，庚寅，壬辰，癸巳，乙未，壬寅，癸卯，甲辰，丙午，辛亥，癸丑，丙辰，丁巳，壬成。'),
    listQuote: '甲子，乙丑，丙寅，戊辰，庚午，丁丑，戊寅，乙酉，庚寅，壬辰，癸巳，乙未，壬寅，癸卯，甲辰，丙午，辛亥，癸丑，丙辰，丁巳，壬戌。',
  },
  {
    id: 'maifang', label: '买房置产', section: '买田地房产吉日', yi: '定成', ji: '破',
    list: ganzhiList('辛未，丙子，丁丑，壬午，癸末，甲申，辛卯，壬辰，乙未，庚子，癸卯，丁未，戊申，壬子，甲寅，乙卯，己未，辛酉。'),
    listQuote: '辛未，丙子，丁丑，壬午，癸未，甲申，辛卯，壬辰，乙未，庚子，癸卯，丁未，戊申，壬子，甲寅，乙卯，己未，辛酉。宜定、成日。',
    extraJi: (f) => (f.gan === '戊' ? '彭祖百忌：戊不受田，田主不祥' : null),
  },
  {
    id: 'dongtu', label: '动土装修', section: '动土开基吉日', yi: '除定执成开', ji: '建破平收', wantDe: true, star: ['造作', '起造', '起盖', '修造'],
    list: ganzhiList('甲子，癸酉，戊寅，已卯，庚辰，辛巳，甲申，丙戌，甲午，丙申，戊戌，已亥，庚子、甲辰。癸丑。'),
    listQuote: '甲子，癸酉，戊寅，己卯，庚辰，辛巳，甲申，丙戌，甲午，丙申，戊戌，己亥，庚子，甲辰，癸丑。宜天德、月德、月空、天恩、黄道，及除、定、执、成、开日。忌建、破、平、收日。',
    extraJi: (f) => (f.ganzhi === '戊午' ? '戊午日，黄帝死日，忌动土' : null),
  },
  {
    id: 'shangren', label: '上任入职', section: '上官赴任吉日', ji: '建破平收满闭', star: ['上官', '赴任'], liJue: true,
    list: ganzhiList('甲子，丙寅，丁卯，戊辰，己巳，庚午，乙亥，丙子，已卯，壬午，甲申，乙酉，丙戌，戊子，癸巳，已亥，庚子，壬寅，丙午，戊申，庚戌，辛亥，壬子，癸丑，庚申，辛酉。'),
    listQuote: '甲子，丙寅，丁卯，戊辰，己巳，庚午，乙亥，丙子，己卯，壬午，甲申，乙酉，丙戌，戊子，癸巳，己亥，庚子，壬寅，丙午，戊申，庚戌，辛亥，壬子，癸丑，庚申，辛酉。忌建、破、平、收、满、闭日。',
    extraJi: (f) => ([4, 7, 16, 19, 28].includes(f.lunarDay) ? '四不祥日：上官初四不为祥，初七十六最堪伤，十九更嫌二十八' : null),
  },
  {
    id: 'ruxue', label: '入学拜师', section: '入学吉日', yi: '平定成开', ji: '闭破',
    list: ganzhiList('甲戌，乙亥，丙子，癸未，甲申，丁亥，庚寅，辛卯，壬辰，乙未，丙申，癸卯，甲辰，乙巳，丙午，丁未，甲寅，乙卯，丙辰，庚申，辛酉。'),
    listQuote: '甲戌，乙亥，丙子，癸未，甲申，丁亥，庚寅，辛卯，壬辰，乙未，丙申，癸卯，甲辰，乙巳，丙午，丁未，甲寅，乙卯，丙辰，庚申，辛酉。宜平、定、成、开日。忌闭、破、先贤死葬并四废日。',
    extraJi: (f) => (['乙丑', '丙寅', '辛未'].includes(f.ganzhi) ? '先贤死葬日（孔子乙丑日死、葬；仓颉丙寅日死、辛未日葬）：忌入学求师' : null),
  },
  {
    id: 'kaoshi', label: '应试赴考', section: '应试赴举吉日', ji: '破',
    byMonth: {
      1: EXAM('乙丑，辛未，乙未，丁酉'), 2: EXAM('丙寅，已卯，辛卯，壬寅，癸卯，丙申，丁巳'), 3: EXAM('癸酉，庚辰，丁酉，己酉'),
      4: EXAM('庚辰，甲辰，壬辰，甲子，庚子'), 5: EXAM('甲申，乙亥，庚辰，甲辰，丁亥'), 6: EXAM('丙寅，庚寅，甲寅'), 7: EXAM('辛未，丁未'),
      8: EXAM('丙寅，庚寅，癸巳，乙巳，丁巳'), 9: EXAM('己巳，癸巳，丁酉，已卯'), 10: EXAM('庚辰，庚午，甲午，壬辰'), 11: EXAM('甲子，庚子，乙巳'),
      12: EXAM('甲申，丙申，辛卯，癸卯，甲子，庚子，庚午'),
    },
    listQuote: '应试赴举吉日，逐月开列（正月：乙丑，辛未，乙未，丁酉；二月：丙寅，己卯，辛卯，壬寅，癸卯，丙申，丁巳……）。',
  },
  {
    id: 'shoucai', label: '收账纳财', section: '纳财收债吉日', yi: '收满', ji: '破', wantDe: true,
    list: ganzhiList('乙丑，丙寅，壬午，庚寅，庚子，乙巳，丙午，甲寅，辛酉。'),
    listQuote: '乙丑，丙寅，壬午，庚寅，庚子，乙巳，丙午，甲寅，辛酉。宜天、月德，收、满日。',
    extraJi: (f) => (isLongShort(f) ? '长短星日：忌纳财' : null),
  },
  {
    id: 'anchuang', label: '安床', section: '安床吉日', yi: '开危', ji: '建破平收',
    list: ganzhiList('甲子，乙丑，丙寅，丁卯，己巳，庚午，辛未，甲戌，丙子，丁丑，庚辰，辛巳，乙酉，丙戌，丁亥，戊子，癸巳，丁酉，戊戌，已亥，庚子，壬寅，癸卯，甲辰，乙巳，丙午，甲寅，乙卯，丙辰，丁巳，戊午，己未，辛酉，壬戌。'),
    listQuote: '甲子，乙丑，丙寅，丁卯，己巳……己未，辛酉，壬戌。宜开、危日。忌建、破、平、收日，及申日。',
    extraJi: (f) => (f.zhi === '申' ? '彭祖百忌：申不安床，鬼祟入房' : ['心', '昴', '奎', '娄', '箕', '尾', '参', '危'].includes(f.xiu) ? `造床忌宿歌：心昴奎娄箕尾参，危宿逢之总不安（今日${f.xiu}宿）` : null),
  },
  {
    id: 'caiyi', label: '裁衣做衣', section: '合帐裁衣吉日', yi: '成开', ji: '破',
    list: ganzhiList('甲子，乙丑，戊辰，己巳，癸酉，甲戌，丙子，丁丑，已卯，丙戌，丁亥，戊子，已丑，庚寅，壬辰，癸巳，甲午，乙未，丙申，戊戌，庚子，辛丑，癸卯，甲辰，乙巳，癸丑，甲寅，乙卯，丙辰，戊申，辛酉，壬戍。'),
    listQuote: '甲子，乙丑，戊辰，己巳，癸酉……辛酉，壬戌。裁衣喜：成、开日。忌天贼、火星、长短星。',
    extraJi: (f) => (isLongShort(f) ? '长短星日：忌裁衣' : null),
  },
];

/** 许真君《玉匣记》日期：祈福还愿逐日吉凶。 */
const QIFU: [string, '大吉' | '吉' | '平' | '凶', string][] = [
  ['乙丑', '大吉', '诸神在地，若人建醮还愿，求男乞女祈福，受福十倍。'],
  ['丙寅', '凶', '诸神在天，若人求福还愿，反受其殃。'],
  ['丁卯戊辰己巳', '大吉', '诸神在地，若人求福，拜表祭祀……收福十倍。'],
  ['庚午辛未', '凶', '诸神在天曹辇石下，在地府，若人求福祭祀还愿，主人疾厄，大凶。'],
  ['壬申', '大吉', '诸神在天，止于地府，若人求福祭祀……收福十倍，大吉。'],
  ['癸酉', '平', '祭祀河伯水官，用之大吉，其余求福者凶。'],
  ['甲戌乙亥', '吉', '若人求福，门首立愿，即得神下，却去其殃，其门首用辰时祭则吉。'],
  ['丙子丁丑戊寅', '凶', '若人求福，反招横祸，及损人口。此三日大凶。'],
  ['己卯庚辰', '大吉', '诸神下地府，若人求福，利益子孙，荣华富贵。'],
  ['辛巳', '凶', '若人求福，主死亡……大凶。'],
  ['壬午癸未', '凶', '不可祭祀……大凶。'],
  ['甲申乙酉', '大吉', '诸神在天，降下地府、人间，若人求福……收福十倍。此二日大利。'],
  ['丙戌丁亥', '大吉', '诸神在天，降下人间、地府，若人求福……获福大量功德，大吉庆也。'],
  ['戊子己丑', '大吉', '若人求福祭祀，酬恩了愿，大吉。若此日咒诅，大凶。'],
  ['庚寅', '凶', '诸神在天，会算簿案……大凶。'],
  ['辛卯', '平', '若人立愿招魂代命，设荐先亡，用之平平。'],
  ['壬辰癸巳', '凶', '若人求福祭祀，反生疾病……大凶。'],
  ['甲午', '大吉', '诸神普降人间……其日收福十倍，利益子孙，上吉大利。'],
  ['乙未', '吉', '诸神在天，若人作福，必得小吉。'],
  ['丙申丁酉戊戌', '凶', '求福，主大凶。'],
  ['己亥', '大吉', '诸神在天，从玉帝差降人间、地府，求福祭祀……主人寿长，大吉。'],
  ['庚子辛丑', '凶', '若人祭祀求福，主疾病有灾，大凶。'],
  ['壬寅癸卯', '大吉', '若人求福许愿，答谢天地，百事大吉。'],
  ['甲辰', '凶', '诸神在天宫，求福大凶。'],
  ['乙巳', '大吉', '诸神在人间、地府，求福祭祀了愿，收福十倍，大吉。'],
  ['丙午', '凶', '诸神在天，不在人间，求神，大凶。'],
  ['丁未', '大吉', '诸神在地府，若人求福了愿，上表拜章，大吉。'],
  ['戊申', '凶', '求福了愿者，损家长，伤师人，凶。'],
  ['己酉', '大吉', '上界天赦，若人求福，进田蚕，大吉。'],
  ['庚戌辛亥', '平', '小小祈福，半吉；如上章拜表，大凶。'],
  ['壬子癸丑', '凶', '若人求福了愿，拜章上表，主伤人口。用此二日，大凶。'],
  ['甲寅乙卯', '大吉', '诸神在人间、地府，若人求福……延生度厄，大吉。'],
  ['丙辰丁巳戊午己未', '凶', '诸神俱在天，若人求福祭祀，主人家召祸。此四日大凶。'],
  ['庚申', '大吉', '一应诸神降黄道朝五帝，此日开天门，作福祭祀，修斋上表，福有十倍，大吉利。'],
  ['辛酉', '凶', '若人求福，反致大凶。'],
  ['壬戌癸亥', '凶', '乃六神穷日，人间求福，犯孤寡，百事不利，大凶。'],
];
export function qifu(f: DayFacts): { verdict: '大吉' | '吉' | '平' | '凶' | '未载'; quote: string } {
  for (const [days, verdict, quote] of QIFU) if (ganzhiList(days).has(f.ganzhi)) return { verdict, quote };
  return { verdict: '未载', quote: '许真君《玉匣记》日期未载此日。' };
}

// ---------------------------------------------------------------- 判一日一事

export type Level = '上吉' | '吉' | '忌';
export interface Judged {
  date: string;
  facts: DayFacts;
  level: Level;
  reasons: string[];
  cautions: string[];
  ji: string[];
}

function judgeEvent(rule: EventRule, f: DayFacts): Judged {
  const reasons: string[] = [];
  const cautions: string[] = [];
  const ji: string[] = [];
  const list = rule.byMonth ? rule.byMonth[f.monthNo] : rule.list;
  const inList = !!list?.has(f.ganzhi);
  if (inList) reasons.push(`${f.ganzhi}日在《${rule.section}》之列`);
  else ji.push(`${f.ganzhi}日不在《${rule.section}》之列`);
  for (const w of baishiJi(f)) if (!w.name.startsWith('四') || rule.liJue) ji.push(w.name);
  if (rule.ji && rule.ji.includes(f.jianchu)) ji.push(`${f.jianchu}日，${rule.section}所忌`);
  const extra = rule.extraJi?.(f);
  if (extra) ji.push(extra);
  const star = jiuxing(f);
  if (rule.star && star.harms.some((h) => rule.star!.includes(h))) ji.push(`九星值${star.star}：${star.text}`);
  if (star.good) reasons.push(`九星值${star.star}，能解诸凶`);
  let top = false;
  if (rule.yi && rule.yi.includes(f.jianchu)) {
    reasons.push(`${f.jianchu}日，正合所宜`);
    top = true;
  }
  const de = deShen(f);
  if (rule.wantDe && de.length) {
    reasons.push(`值${de.join('、')}`);
    top = true;
  }
  const hh = huangHei(f.jianchu);
  if (hh.label === '黑道') cautions.push('黑道日');
  return { date: f.date, facts: f, level: ji.length ? '忌' : top || star.good ? '上吉' : '吉', reasons, cautions, ji };
}

// ---------------------------------------------------------------- 婚嫁

const CHONG: Record<string, string> = { 子: '午', 丑: '未', 寅: '申', 卯: '酉', 辰: '戌', 巳: '亥', 午: '子', 未: '丑', 申: '寅', 酉: '卯', 戌: '辰', 亥: '巳' };
const CHUAN: Record<string, string> = { 子: '未', 未: '子', 丑: '午', 午: '丑', 寅: '巳', 巳: '寅', 卯: '辰', 辰: '卯', 申: '亥', 亥: '申', 酉: '戌', 戌: '酉' };
/** 女命行嫁月：大利、小利（媒人）、妨翁姑、妨父母、妨夫主、妨本身（节气月序）。 */
const MARRY_MONTHS: Record<string, Record<string, number[]>> = {
  子午: { 大利: [6, 12], 小利: [1, 7], 妨翁姑: [2, 8], 妨父母: [3, 9], 妨夫主: [4, 10], 妨本身: [5, 11] },
  丑未: { 大利: [5, 11], 小利: [4, 10], 妨翁姑: [3, 9], 妨父母: [2, 8], 妨夫主: [1, 7], 妨本身: [6, 12] },
  寅申: { 大利: [2, 8], 小利: [3, 9], 妨翁姑: [4, 10], 妨父母: [5, 11], 妨夫主: [6, 12], 妨本身: [1, 7] },
  卯酉: { 大利: [1, 7], 小利: [6, 12], 妨翁姑: [5, 11], 妨父母: [4, 10], 妨夫主: [3, 9], 妨本身: [2, 8] },
  辰戌: { 大利: [4, 10], 小利: [5, 11], 妨翁姑: [6, 12], 妨父母: [1, 7], 妨夫主: [2, 8], 妨本身: [3, 9] },
  巳亥: { 大利: [3, 9], 小利: [2, 8], 妨翁姑: [1, 7], 妨父母: [6, 12], 妨夫主: [5, 11], 妨本身: [4, 10] },
};
const step = (z: string, n: number) => ZHI[(ZHI.indexOf(z) + n + 120) % 12];

export interface Couple {
  /** 女方、男方生肖（地支）。 */
  bride: string;
  groom: string;
}

/** 当年是否犯女命禁行嫁年、男命禁婚年。 */
export function marriageYear(yearZhi: string, c: Couple): string[] {
  const out: string[] = [];
  // 女命：每从卯上起子，逆数到本年太岁止。
  if (step('卯', -ZHI.indexOf(yearZhi)) === c.bride) out.push(`女命禁行嫁年：${yearZhi}年忌属${ANIMAL[c.bride]}的女方出闺`);
  // 男命：当年太岁前五相。
  if (step(yearZhi, 5) === c.groom) out.push(`男命禁婚年：${yearZhi}年忌属${ANIMAL[c.groom]}的男方娶亲`);
  return out;
}

export function judgeMarriage(f: DayFacts, c: Couple): Judged & { monthClass: string } {
  const reasons: string[] = [];
  const cautions: string[] = [];
  const ji: string[] = [];
  const row = MARRY_MONTHS[Object.keys(MARRY_MONTHS).find((k) => k.includes(c.bride))!];
  const monthClass = Object.entries(row).find(([, ms]) => ms.includes(f.monthNo))?.[0] ?? '';
  if (monthClass === '大利') reasons.push(`${MONTH_CN[f.monthNo]}月为属${ANIMAL[c.bride]}女命行嫁大利月`);
  else if (monthClass === '小利') cautions.push(`${MONTH_CN[f.monthNo]}月为小利月（利媒人），可用而次之`);
  else if (monthClass === '妨夫主' || monthClass === '妨本身') ji.push(`${MONTH_CN[f.monthNo]}月${monthClass}`);
  else cautions.push(`${MONTH_CN[f.monthNo]}月${monthClass}（无翁姑或父母者不忌）`);
  if (f.zhi === '亥') ji.push('彭祖百忌：亥不嫁娶，必主分张');
  for (const w of baishiJi(f)) ji.push(w.name);
  if (f.jianchu === '闭') ji.push('闭日，闭破不相当');
  // 女命行嫁忌日：当梁（平）、勾绞（收），从女命上起建。
  const dang = step(c.bride, 3);
  const gou = step(c.bride, 9);
  if (f.zhi === dang) ji.push(`女命当梁日（属${ANIMAL[c.bride]}忌${dang}日）`);
  if (f.zhi === gou) ji.push(`女命勾绞日（属${ANIMAL[c.bride]}忌${gou}日）`);
  for (const [who, z] of [['女方', c.bride], ['男方', c.groom]] as const) {
    if (CHONG[z] === f.zhi) ji.push(`${f.zhi}日冲${who}本命（属${ANIMAL[z]}）`);
    if (CHUAN[z] === f.zhi) ji.push(`${f.zhi}日与${who}本命相穿（六害）`);
  }
  const star = jiuxing(f);
  if (!star.good) ji.push(`九星值${star.star}：${star.text}`);
  else reasons.push(`九星值${star.star}，能解诸凶`);
  const de = deShen(f);
  if (de.length) reasons.push(`值${de.join('、')}（凡嫁娶宜用）`);
  if (f.jianchu === '收') reasons.push('收日：收嫁娶');
  const x = XIU[f.xiu];
  if (x?.luck === '凶') cautions.push(`${x.name}值日，宿歌于婚姻不利`);
  if (huangHei(f.jianchu).label === '黑道') cautions.push('黑道日：命新人穿黄鞋，解之大吉');
  return { date: f.date, facts: f, level: ji.length ? '忌' : monthClass === '大利' ? '上吉' : '吉', reasons, cautions, ji, monthClass };
}

// ---------------------------------------------------------------- 对外

export const EVENT_LIST: { id: EventId; label: string }[] = [
  { id: 'jiaqu', label: '婚嫁' },
  ...EVENTS.map((e) => ({ id: e.id, label: e.label })),
  { id: 'qifu', label: '祈福还愿' },
];

export function judge(id: EventId, date: string, couple?: Couple): Judged {
  const f = dayFacts(date);
  if (id === 'jiaqu') {
    if (!couple) throw new Error('婚嫁择日需要男女双方生肖');
    return judgeMarriage(f, couple);
  }
  if (id === 'qifu') {
    const q = qifu(f);
    const ji = q.verdict === '凶' ? [q.quote] : [];
    return { date, facts: f, level: q.verdict === '大吉' ? '上吉' : q.verdict === '凶' || q.verdict === '未载' ? '忌' : '吉', reasons: q.verdict === '凶' ? [] : [q.quote], cautions: [], ji };
  }
  return judgeEvent(EVENTS.find((e) => e.id === id)!, f);
}

/** 从某日起往后找吉日（不含忌日）。 */
export function goodDays(id: EventId, from: string, days: number, couple?: Couple): Judged[] {
  const [y, m, d] = from.split('-').map(Number);
  const out: Judged[] = [];
  let s = Solar.fromYmd(y, m, d);
  for (let i = 0; i < days; i++) {
    const date = `${s.getYear()}-${pad(s.getMonth())}-${pad(s.getDay())}`;
    const j = judge(id, date, couple);
    if (j.level !== '忌') out.push(j);
    s = s.next(1);
  }
  return out;
}

/** 今日宜忌一览。 */
export function today(date: string) {
  const f = dayFacts(date);
  const results = EVENTS.map((e) => ({ id: e.id, label: e.label, j: judgeEvent(e, f) }));
  const q = qifu(f);
  return {
    facts: f,
    huangHei: huangHei(f.jianchu),
    xiu: XIU[f.xiu],
    jiuxing: jiuxing(f),
    pengzu: pengzu(f),
    de: deShen(f),
    warnings: baishiJi(f),
    qifu: q,
    yi: results.filter((r) => r.j.level !== '忌'),
    ji: results.filter((r) => r.j.level === '忌' && r.j.ji.some((x) => !x.includes('不在《'))),
  };
}
