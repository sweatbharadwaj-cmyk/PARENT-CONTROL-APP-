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
  sky: { stroke: '#0284c7', track: '#e0f2fe', text: 'text-sky-700' },
  emerald: { stroke: '#059669', track: '#d1fae5', text: 'text-emerald-700' },
  rose: { stroke: '#e11d48', track: '#ffe4e6', text: 'text-rose-600' },
  amber: { stroke: '#d97706', track: '#fef3c7', text: 'text-amber-700' },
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
          style={{ transition: 'stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className={`font-mono-num text-[11px] font-extrabold ${palette.text}`}>
          {label ?? `${clamped}%`}
        </span>
        {sublabel && (
          <span className="mt-0.5 text-[8px] font-semibold text-slate-500">{sublabel}</span>
        )}
      </div>
    </div>
  );
};
