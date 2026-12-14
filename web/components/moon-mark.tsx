/** Logo「月升」：夜空圓章裡的月亮與兩道光帶。同一頁出現多次時用不同 id。 */
export function MoonMark({ id, className }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden className={className}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8a7fc9" />
          <stop offset=".45" stopColor="#3c4f9a" />
          <stop offset="1" stopColor="#16224f" />
        </linearGradient>
        <radialGradient id={`${id}-moon`} cx=".4" cy=".4" r=".6">
          <stop offset="0" stopColor="#fff8e6" />
          <stop offset=".6" stopColor="#ffd9a8" />
          <stop offset="1" stopColor="#f5a87a" />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <circle cx="60" cy="60" r="58" />
        </clipPath>
      </defs>
      <circle cx="60" cy="60" r="58" fill={`url(#${id}-sky)`} />
      <g clipPath={`url(#${id}-clip)`}>
        <circle cx="72" cy="42" r="19" fill={`url(#${id}-moon)`} />
        <path d="M-4 84 C 26 56, 52 104, 82 76 S 112 58, 124 66" fill="none" stroke="#ff8a5c" strokeWidth="6" strokeLinecap="round" />
        <path d="M-4 98 C 28 72, 54 116, 84 90 S 112 74, 124 82" fill="none" stroke="#c08bff" strokeWidth="5" strokeLinecap="round" />
      </g>
    </svg>
  );
}
