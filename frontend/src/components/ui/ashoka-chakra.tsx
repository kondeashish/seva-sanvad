import * as React from 'react';

/**
 * Decorative Ashoka Chakra (24-spoke wheel) rendered as an inline SVG.
 * Inherits `currentColor` for stroke, so control it with a text color class
 * (e.g. `text-white/10`). Purely ornamental — always mark the caller aria-hidden.
 */
export function AshokaChakra({
  className,
  ...props
}: React.SVGProps<SVGSVGElement>) {
  const spokes = Array.from({ length: 24 }, (_, i) => (i * 15 * Math.PI) / 180);

  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      stroke="currentColor"
      {...props}
    >
      <circle cx="50" cy="50" r="47" strokeWidth="1.5" />
      <circle cx="50" cy="50" r="6" strokeWidth="1.5" />
      {spokes.map((a, i) => (
        <line
          key={i}
          x1={50 + 6 * Math.cos(a)}
          y1={50 + 6 * Math.sin(a)}
          x2={50 + 47 * Math.cos(a)}
          y2={50 + 47 * Math.sin(a)}
          strokeWidth="1.25"
        />
      ))}
    </svg>
  );
}
