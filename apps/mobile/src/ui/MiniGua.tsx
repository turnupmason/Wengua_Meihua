/** A small drawn hexagram (问事录): six bars, bottom first, the moving line in cinnabar. */
export function MiniGua({ bits, moving, className = 'mini-gua' }: { bits: readonly number[]; moving?: number | null; className?: string }) {
  // 30 wide, six 3-high bars with 2.6 between.
  return (
    <svg className={className} viewBox="0 0 30 31" aria-hidden="true">
      {bits.map((b, i) => {
        const y = 31 - 3 - i * 5.6;
        const cls = moving === i + 1 ? 'is-moving' : undefined;
        return b ? <rect key={i} className={cls} x="0" y={y} width="30" height="3" rx="0.6" /> : (
          <g key={i} className={cls}>
            <rect x="0" y={y} width="12.6" height="3" rx="0.6" />
            <rect x="17.4" y={y} width="12.6" height="3" rx="0.6" />
          </g>
        );
      })}
    </svg>
  );
}
