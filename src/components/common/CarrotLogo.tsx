interface CarrotLogoProps {
  size?: number;
  className?: string;
  /** Optional calorie progress fraction (0..1+). When provided, mirrors progress on the segmented outer ring and reveals the checkmark at >= 1. */
  progress?: number;
}

interface RingSegmentSpec {
  d: string;
  startFrac: number;
  endFrac: number;
}

const RAW_RING_SEGMENTS: { d: string; x1: number; y1: number; x2: number; y2: number }[] = [
  { d: 'M 134.49 35.23 A 93 93 0 0 1 192.02 60.54', x1: 134.49, y1: 35.23, x2: 192.02, y2: 60.54 },
  { d: 'M 200.27 69.47 A 93 93 0 0 1 196.57 190.83', x1: 200.27, y1: 69.47, x2: 196.57, y2: 190.83 },
  { d: 'M 188.4 198.72 A 93 93 0 0 1 66.99 198.19', x1: 188.4, y1: 198.72, x2: 66.99, y2: 198.19 },
  { d: 'M 58.89 190.23 A 93 93 0 0 1 56.24 68.84', x1: 58.89, y1: 190.23, x2: 56.24, y2: 68.84 },
  { d: 'M 64.57 59.98 A 93 93 0 0 1 121.51 35.23', x1: 64.57, y1: 59.98, x2: 121.51, y2: 35.23 },
];

const RING_SEGMENTS: RingSegmentSpec[] = (() => {
  const cx = 128;
  const cy = 128;
  const spans = RAW_RING_SEGMENTS.map((seg) => {
    const a1 = Math.atan2(seg.y1 - cy, seg.x1 - cx);
    const a2 = Math.atan2(seg.y2 - cy, seg.x2 - cx);
    let delta = a2 - a1;
    if (delta <= 0) delta += Math.PI * 2;
    return delta;
  });
  const total = spans.reduce((acc, s) => acc + s, 0);
  let cursor = 0;
  return RAW_RING_SEGMENTS.map((seg, idx) => {
    const startFrac = cursor / total;
    cursor += spans[idx];
    const endFrac = cursor / total;
    return { d: seg.d, startFrac, endFrac };
  });
})();

export function CarrotLogo({ size = 40, className = '', progress }: CarrotLogoProps) {
  const isTracked = typeof progress === 'number';
  const safeProgress = isTracked && Number.isFinite(progress) ? Math.max(0, progress) : 1;
  const clampedFill = Math.min(1, safeProgress);
  const showCheckmark = !isTracked || safeProgress >= 1;

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center text-[var(--accent-ring)] bg-transparent ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        width={size}
        height={size}
        viewBox="24 24 208 208"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {isTracked ? (
          <>
            {/* Inactive silver base segments */}
            <g
              className="text-[#CBD5E1] dark:text-[#94A3B8]"
              stroke="currentColor"
              strokeWidth="17"
              strokeLinecap="butt"
              fill="none"
            >
              {RING_SEGMENTS.map((seg, idx) => (
                <path key={`base-${idx}`} d={seg.d} />
              ))}
            </g>

            {/* Real-time progress overlay along the exact segmented ring path */}
            <g stroke="currentColor" strokeWidth="17" strokeLinecap="butt" fill="none">
              {RING_SEGMENTS.map((seg, idx) => {
                const span = seg.endFrac - seg.startFrac;
                const segFill =
                  span > 0
                    ? Math.max(0, Math.min(1, (clampedFill - seg.startFrac) / span))
                    : 0;
                return (
                  <path
                    key={`fill-${idx}`}
                    d={seg.d}
                    pathLength={100}
                    strokeDasharray="100 100"
                    strokeDashoffset={100 - segFill * 100}
                    strokeOpacity={segFill > 0 ? 1 : 0}
                    className="transition-[stroke-dashoffset,stroke-opacity] duration-300 ease-out"
                  />
                );
              })}
            </g>
          </>
        ) : (
          /* Static 5-segment circular outer ring */
          <g stroke="currentColor" strokeWidth="17" strokeLinecap="butt" fill="none">
            {RING_SEGMENTS.map((seg, idx) => (
              <path key={`static-${idx}`} d={seg.d} />
            ))}
          </g>
        )}

        {/* Bold rounded-corner D */}
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 83 84 Q 83 74 93 74 H 124 C 161 74 183 96 183 127.5 C 183 159 161 181 124 181 H 93 Q 83 181 83 171 V 84 Z M 107 93 V 162 H 124 C 146 162 159 148 159 127.5 C 159 107 146 93 124 93 H 107 Z"
          fill="currentColor"
        />

        {/* Centered checkmark inside the D (revealed at >= 100% calorie goal) */}
        <path
          d="M 117 128 L 128 138 L 149 116"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
          style={{ opacity: showCheckmark ? 1 : 0 }}
          className="transition-opacity duration-300 ease-out"
        />
      </svg>
    </span>
  );
}
