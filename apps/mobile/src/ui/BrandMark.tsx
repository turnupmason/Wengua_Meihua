/**
 * The Wengua Labs mark (2026-12-01, brand/README.md): 「问」 as 门 around the trigram 兑 —
 * 《说卦》「兑为口」, so 门 with 口 inside reads 问. Lines of 兑 from the top: broken, solid, solid.
 * Same geometry as brand/scripts/build_brand.py and scripts/build-app-icon.py.
 */
import { useId } from 'react';

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="20 18 60 66" fill="currentColor" aria-hidden="true">
      <rect x="20" y="18" width="7" height="66" />
      <rect x="20" y="18" width="13" height="7" />
      <rect x="39" y="18" width="41" height="7" />
      <rect x="73" y="18" width="7" height="66" />
      <rect x="35" y="38" width="12" height="6" />
      <rect x="53" y="38" width="12" height="6" />
      <rect x="35" y="51" width="30" height="6" />
      <rect x="35" y="64" width="30" height="6" />
    </svg>
  );
}

/** 问卦•黄历的标志「历本坤」（黄历仓库 brand/huangli，2026-12-07 定稿）：一页历本，页中坤卦。 */
export function HuangliMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="14 12 72 80" fill="currentColor" aria-hidden="true">
      <rect x="20" y="26" width="7" height="60" /><rect x="73" y="26" width="7" height="60" /><rect x="20" y="26" width="60" height="11" /><rect x="20" y="79" width="60" height="7" />
      <rect x="33" y="18" width="7" height="14" /><rect x="60" y="18" width="7" height="14" />
      <rect x="35" y="43" width="12" height="6" /><rect x="35" y="56" width="12" height="6" /><rect x="35" y="69" width="12" height="6" />
      <rect x="53" y="43" width="12" height="6" /><rect x="53" y="56" width="12" height="6" /><rect x="53" y="69" width="12" height="6" />
    </svg>
  );
}

/** 问卦•梅花易数的标志「月洞观梅」（黄历仓库 brand/meihua，创始人 2026-12-07 选定）：圆月洞门，门中一朵梅。 */
export function MeihuaMark({ className }: { className?: string }) {
  const id = `mh${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`; // url(#…) 里不放冒号
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <defs><mask id={id}><rect width="64" height="64" fill="#fff" /><circle cx="32" cy="34.09" r="4.44" fill="#000" /></mask></defs>
      <path d="M22.35 5.48 A28.22 28.22 0 1 1 14.62 9.76" fill="none" stroke="currentColor" strokeWidth="6.27" />
      <g fill="currentColor">
        <g mask={`url(#${id})`}><circle cx="32" cy="25.21" r="6.48" /><circle cx="40.45" cy="31.34" r="6.48" /><circle cx="37.22" cy="41.28" r="6.48" /><circle cx="26.78" cy="41.28" r="6.48" /><circle cx="23.55" cy="31.34" r="6.48" /></g>
        <circle cx="32" cy="34.09" r="1.95" />
      </g>
    </svg>
  );
}
