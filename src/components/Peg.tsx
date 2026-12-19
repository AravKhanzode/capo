/** A small tuning-peg head drawn in SVG. `turn` is in quarter turns. */
export function Peg({ turn = 0, className = "" }: { turn?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`peg inline-block shrink-0 ${className}`}
      style={{ transform: `rotate(${turn * 90}deg)` }}
    >
      {/* button (the part you turn) */}
      <path d="M12 2c3.2 0 5 1.6 5 4.2 0 1.8-1 3-2.3 3.6V12h-5.4V9.8C8 9.2 7 8 7 6.2 7 3.6 8.8 2 12 2Z" fill="currentColor" opacity="0.9" />
      {/* collar and post */}
      <rect x="9" y="12" width="6" height="3" rx="0.8" fill="currentColor" opacity="0.65" />
      <circle cx="12" cy="19" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.6" opacity="0.8" />
      <circle cx="12" cy="19" r="0.9" fill="currentColor" />
    </svg>
  );
}
