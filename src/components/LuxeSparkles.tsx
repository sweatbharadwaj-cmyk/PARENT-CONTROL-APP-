import React from 'react';

interface LuxeSparklesProps {
  className?: string;
  dense?: boolean;
}

const FourPointStar: React.FC<{ className?: string; size?: number }> = ({
  className = '',
  size = 12,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    <path
      fill="#FFFDF5"
      d="M12 0L14.4 9.6L24 12L14.4 14.4L12 24L9.6 14.4L0 12L9.6 9.6Z"
    />
  </svg>
);

/**
 * Renders 4-point diamond sparkles at frosted crystal corners matching the reference launcher polish.
 */
export const LuxeSparkles: React.FC<LuxeSparklesProps> = ({
  className = '',
  dense = false,
}) => (
  <span aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-visible ${className}`}>
    <FourPointStar
      size={dense ? 11 : 13}
      className="absolute -top-1.5 -left-1.5 drop-shadow-[0_0_5px_rgba(255,248,200,0.95)]"
    />
    <FourPointStar
      size={dense ? 10 : 12}
      className="absolute -bottom-1.5 -right-1.5 drop-shadow-[0_0_5px_rgba(255,248,200,0.95)]"
    />
    {dense && (
      <>
        <FourPointStar
          size={9}
          className="absolute -top-1 -right-1 opacity-85 drop-shadow-[0_0_4px_rgba(254,240,138,0.85)]"
        />
        <FourPointStar
          size={9}
          className="absolute -bottom-1 -left-1 opacity-85 drop-shadow-[0_0_4px_rgba(254,240,138,0.85)]"
        />
      </>
    )}
  </span>
);
