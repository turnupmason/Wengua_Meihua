/**
 * 手机号登录用的号码（2026-12-03）：国家或地区区号加号码，拼成国际格式（E.164）交给账号服务发短信。
 */

/** 常用的国家和地区（先列华人多的地方）：地区代码、区号、中文名。 */
export const COUNTRIES: readonly { region: string; code: string; name: string }[] = [
  { region: 'CN', code: '86', name: '中国大陆' },
  { region: 'HK', code: '852', name: '中国香港' },
  { region: 'MO', code: '853', name: '中国澳门' },
  { region: 'TW', code: '886', name: '中国台湾' },
  { region: 'US', code: '1', name: '美国' },
  { region: 'CA', code: '1', name: '加拿大' },
  { region: 'SG', code: '65', name: '新加坡' },
  { region: 'MY', code: '60', name: '马来西亚' },
  { region: 'AU', code: '61', name: '澳大利亚' },
  { region: 'NZ', code: '64', name: '新西兰' },
  { region: 'GB', code: '44', name: '英国' },
  { region: 'JP', code: '81', name: '日本' },
  { region: 'KR', code: '82', name: '韩国' },
  { region: 'TH', code: '66', name: '泰国' },
  { region: 'PH', code: '63', name: '菲律宾' },
  { region: 'ID', code: '62', name: '印度尼西亚' },
  { region: 'VN', code: '84', name: '越南' },
  { region: 'DE', code: '49', name: '德国' },
  { region: 'FR', code: '33', name: '法国' },
  { region: 'IT', code: '39', name: '意大利' },
  { region: 'ES', code: '34', name: '西班牙' },
  { region: 'NL', code: '31', name: '荷兰' },
  { region: 'AE', code: '971', name: '阿联酋' },
];

/** The region to start with: the device's own when listed, else the US (the first App Store). */
export function defaultCountry(locale: string = typeof navigator !== 'undefined' ? navigator.language : 'en-US'): string {
  const region = (locale.split(/[-_]/).find((p, i) => i > 0 && /^[A-Za-z]{2}$/.test(p)) ?? '').toUpperCase();
  return COUNTRIES.some((c) => c.region === region) ? region : 'US';
}

/** The area code of a listed region. */
export const codeOf = (region: string) => COUNTRIES.find((c) => c.region === region)?.code ?? '';

/** A phone number as E.164 (+ country code and digits), or null when it cannot be one. */
export function e164(country: string, number: string): string | null {
  const cc = country.replace(/\D/g, '');
  let n = number.replace(/\D/g, '');
  // People often type the trunk 0 (UK 07…, Japan 090…): it is not part of the international number.
  if (cc !== '1' && n.startsWith('0')) n = n.replace(/^0+/, '');
  if (!cc || !n) return null;
  if (cc === '86' && !/^1\d{10}$/.test(n)) return null;
  if (cc === '1' && !/^[2-9]\d{9}$/.test(n)) return null;
  const all = cc + n;
  return all.length >= 8 && all.length <= 15 ? `+${all}` : null;
}

