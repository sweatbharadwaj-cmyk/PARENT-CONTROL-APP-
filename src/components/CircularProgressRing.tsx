import React from 'react';

interface CircularProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  tone?: 'sky' | 'emerald' | 'rose' | 'amber';
  label?: string;
  sublabel?: string;
}

const TONE_MAP = {
  sky: { stroke: '#9b26df', track: '#f3dcff', text: 'text-[#8c24d0]' },
  emerald: { stroke: '#0ea66c', track: '#e2f9ef', text: 'text-emerald-600' },
  rose: { stroke: '#ed2849', track: '#ffe5ea', text: 'text-rose-600' },
  amber: { stroke: '#f5940c', track: '#fef3d6', text: 'text-amber-600' },
};

export const CircularProgressRing: React.FC<CircularProgressRingProps> = ({
  percent,
  size = 56,
  strokeWidth = 6,
  tone = 'sky',
  label,
  sublabel,
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const palette = TONE_MAP[tone];

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={palette.track}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={palette.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className={`font-mono-num text-[11px] font-extrabold ${palette.text}`}>
          {label ?? `${clamped}%`}
        </span>
        {sublabel && (
          <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-wider text-[#52357d]">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
};
