import React from 'react';

interface CircularProgressRingProps {
  percent: number;
  size?: number;
  strokeWidth?: number;
  tone?: 'sky' | 'emerald' | 'rose' | 'amber' | 'violet';
  label?: string;
  sublabel?: string;
  dialStyle?: 'luxe-radial' | 'classic';
}

const TONE_MAP = {
  sky: { stroke: '#fb923c', glow: 'rgba(251,146,60,0.55)', track: 'rgba(255,248,220,0.16)', text: 'text-orange-100' },
  emerald: { stroke: '#fde047', glow: 'rgba(253,224,71,0.58)', track: 'rgba(255,248,220,0.16)', text: 'text-amber-100' },
  rose: { stroke: '#fb7185', glow: 'rgba(251,113,133,0.55)', track: 'rgba(255,248,220,0.16)', text: 'text-rose-100' },
  amber: { stroke: '#f59e0b', glow: 'rgba(245,158,11,0.55)', track: 'rgba(255,248,220,0.16)', text: 'text-amber-100' },
  violet: { stroke: '#e879f9', glow: 'rgba(232,121,249,0.55)', track: 'rgba(255,248,220,0.16)', text: 'text-fuchsia-100' },
};

const TICK_PERCENTS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

export const CircularProgressRing: React.FC<CircularProgressRingProps> = ({
  percent,
  size = 58,
  strokeWidth = 5,
  tone = 'emerald',
  label,
  sublabel,
  dialStyle = 'luxe-radial',
}) => {
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const palette = TONE_MAP[tone];
  const center = size / 2;
  const radius = (size - strokeWidth - 5) / 2;

  // 270-degree speedometer arc from +135deg (bottom-left) clockwise to +405deg (bottom-right)
  const arcFraction = 270 / 360;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * arcFraction;
  const fillLength = (clamped / 100) * arcLength;

  // Needle angle relative to 12-o'clock (-135deg at 0%, 0deg at 50%, +135deg at 100%)
  const needleAngle = -135 + (clamped / 100) * 270;
  const needleTop = Math.max(7, center - radius + strokeWidth + 1.5);

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${
        dialStyle === 'luxe-radial' ? 'luxe-radial-well' : ''
      }`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        {/* Calibrated radial speedometer tick marks */}
        {dialStyle === 'luxe-radial' &&
          TICK_PERCENTS.map((pct) => {
            const deg = -135 + (pct / 100) * 270;
            const isMajor = pct % 20 === 0;
            const outerY = center - radius + strokeWidth * 0.65;
            const innerY = outerY + (isMajor ? 4 : 2.3);
            return (
              <line
                key={pct}
                x1={center}
                y1={outerY}
                x2={center}
                y2={innerY}
                stroke={isMajor ? 'rgba(254,240,138,0.78)' : 'rgba(255,248,220,0.38)'}
                strokeWidth={isMajor ? 1.25 : 0.85}
                strokeLinecap="round"
                transform={`rotate(${deg} ${center} ${center})`}
              />
            );
          })}

        {/* Background 270deg track (rotated +135deg so start is bottom-left) */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={palette.track}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${arcLength} ${circumference}`}
          transform={`rotate(135 ${center} ${center})`}
        />

        {/* Active swept glow arc */}
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={palette.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={`${fillLength} ${circumference}`}
          transform={`rotate(135 ${center} ${center})`}
          style={{
            filter: `drop-shadow(0 0 4px ${palette.glow})`,
            transition: 'stroke-dasharray 240ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />

        {/* Analog crimson-tipped speedometer needle + gold pivot cap */}
        {dialStyle === 'luxe-radial' && (
          <g
            transform={`rotate(${needleAngle} ${center} ${center})`}
            style={{ transition: 'transform 260ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          >
            <line
              x1={center}
              y1={center + 3.5}
              x2={center}
              y2={needleTop + 3.5}
              stroke="#fffdf7"
              strokeWidth={1.6}
              strokeLinecap="round"
            />
            <line
              x1={center}
              y1={needleTop + 4}
              x2={center}
              y2={needleTop}
              stroke="#fb7185"
              strokeWidth={2}
              strokeLinecap="round"
            />
          </g>
        )}

        {dialStyle === 'luxe-radial' && (
          <>
            <circle cx={center} cy={center} r={3.2} fill="#fde047" />
            <circle cx={center} cy={center} r={1.4} fill="#5c3509" />
          </>
        )}
      </svg>

      {/* Digital value anchored cleanly in the bottom 90deg dial opening */}
      <div
        className={`pointer-events-none absolute inset-x-0 flex flex-col items-center text-center leading-none ${
          dialStyle === 'luxe-radial' ? 'bottom-[3px]' : 'inset-y-0 justify-center'
        }`}
      >
        <span className={`font-mono-num text-[10px] font-extrabold drop-shadow ${palette.text}`}>
          {label ?? `${clamped}%`}
        </span>
        {sublabel && dialStyle !== 'luxe-radial' && (
          <span className="mt-0.5 text-[7.5px] font-bold uppercase tracking-wider text-amber-100">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
};
