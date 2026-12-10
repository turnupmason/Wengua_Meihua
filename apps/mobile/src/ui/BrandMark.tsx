/**
 * The Wengua Labs mark (2026-12-01, brand/README.md): 「问」 as 门 around the trigram 兑 —
 * 《说卦》「兑为口」, so 门 with 口 inside reads 问. Lines of 兑 from the top: broken, solid, solid.
 * Same geometry as brand/scripts/build_brand.py and scripts/build-app-icon.py.
 */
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

/**
 * 产品名「问卦•梅花易数」（brand/DESIGN_SYSTEM.md）：U+2022，前后不空格；宋体里「•」字面全角，
 * 包一层 .nm-dot 两边各收 .27em。
 */
export function BrandName({ name }: { name: string }) {
  const [a, b] = name.split('•');
  if (b === undefined) return <>{name}</>;
  return (
    <>
      {a}
      <span className="nm-dot">•</span>
      {b}
    </>
  );
}
