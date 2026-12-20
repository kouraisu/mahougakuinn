import React from 'react';

interface MagicCircleSvgProps {
  step: number;
  totalSteps: number;
  color: string;
  size?: number;
  pulseScore?: number;
  className?: string;
}

const OUTER_CIRC = 2 * Math.PI * 52;
const MID_CIRC = 2 * Math.PI * 41;
const INNER_CIRC = 2 * Math.PI * 22;

const HEX_VERTICES = Array.from({ length: 6 }, (_, i) => {
  const angle = (i * Math.PI) / 3 - Math.PI / 2;
  return {
    x: 60 + Math.cos(angle) * 41,
    y: 60 + Math.sin(angle) * 41,
  };
});

const TRI_A = `${HEX_VERTICES[0].x},${HEX_VERTICES[0].y} ${HEX_VERTICES[2].x},${HEX_VERTICES[2].y} ${HEX_VERTICES[4].x},${HEX_VERTICES[4].y}`;
const TRI_B = `${HEX_VERTICES[1].x},${HEX_VERTICES[1].y} ${HEX_VERTICES[3].x},${HEX_VERTICES[3].y} ${HEX_VERTICES[5].x},${HEX_VERTICES[5].y}`;

export const MagicCircleSvg: React.FC<MagicCircleSvgProps> = ({
  step,
  totalSteps,
  color,
  size = 76,
  pulseScore = 0,
  className = '',
}) => {
  const safeTotal = Math.max(1, totalSteps);
  const clampedStep = Math.max(0, Math.min(safeTotal, step));
  // Subtle preview progress from active voice match before committing a step
  const partialProgress = clampedStep < safeTotal ? Math.min(0.85, pulseScore) * (1 / safeTotal) : 0;
  const ratio = Math.min(1, clampedStep / safeTotal + partialProgress * 0.45);
  const outerOffset = OUTER_CIRC * (1 - Math.min(1, Math.max(0.18, ratio * 1.15)));
  const midOffset = MID_CIRC * (1 - Math.min(1, Math.max(0, (clampedStep + partialProgress * 0.4) / safeTotal * 1.05)));
  const innerOffset = INNER_CIRC * (1 - Math.min(1, Math.max(0, (clampedStep - 0.5) / Math.max(1, safeTotal - 0.5))));
  const isComplete = clampedStep >= safeTotal;
  const litNodes = Math.round((clampedStep / safeTotal) * 6);

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 120 120"
        width={size}
        height={size}
        className="overflow-visible drop-shadow-[0_3px_8px_rgba(24,16,10,0.28)]"
      >
        <defs>
          <radialGradient id={`mc-glow-${color.replace('#', '')}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={color} stopOpacity={isComplete ? 0.62 : 0.22 + ratio * 0.3} />
            <stop offset="70%" stopColor={color} stopOpacity={isComplete ? 0.22 : 0.08 + ratio * 0.12} />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Illuminated dark seal disc for high rune contrast against parchment */}
        <circle cx="60" cy="60" r="57" fill="#231B15" stroke={color} strokeOpacity="0.45" strokeWidth="1.4" />

        {/* Ambient aura disc */}
        <circle
          cx="60"
          cy="60"
          r={48 + ratio * 7}
          fill={`url(#mc-glow-${color.replace('#', '')})`}
          className="transition-all duration-300"
        />

        {/* Faint guide tracks */}
        <circle cx="60" cy="60" r="52" fill="none" stroke={color} strokeOpacity="0.28" strokeWidth="1.2" />
        <circle cx="60" cy="60" r="41" fill="none" stroke={color} strokeOpacity="0.24" strokeWidth="1" strokeDasharray="3 4" />
        <circle cx="60" cy="60" r="22" fill="none" stroke={color} strokeOpacity="0.22" strokeWidth="1" />

        {/* Outer ring — draws progressively */}
        <g className="origin-center animate-circle-spin-slow">
          <circle
            cx="60"
            cy="60"
            r="52"
            fill="none"
            stroke={color}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeDasharray={OUTER_CIRC}
            strokeDashoffset={outerOffset}
            className="transition-[stroke-dashoffset] duration-300 ease-out"
          />
          {/* Small cardinal tick runes */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg, idx) => (
            <line
              key={deg}
              x1="60"
              y1="4"
              x2="60"
              y2="11"
              stroke={color}
              strokeWidth={idx % 2 === 0 ? 1.8 : 1.1}
              strokeOpacity={idx < clampedStep * 3 ? 0.95 : 0.22}
              transform={`rotate(${deg} 60 60)`}
              className="transition-opacity duration-300"
            />
          ))}
        </g>

        {/* Middle ring & hexagram — rotates opposite direction */}
        <g className="origin-center animate-circle-spin-reverse">
          <circle
            cx="60"
            cy="60"
            r="41"
            fill="none"
            stroke={color}
            strokeWidth="1.7"
            strokeDasharray={MID_CIRC}
            strokeDashoffset={midOffset}
            className="transition-[stroke-dashoffset] duration-300 ease-out"
          />
          <polygon
            points={TRI_A}
            fill="none"
            stroke={color}
            strokeWidth="1.5"
            strokeOpacity={clampedStep >= 1 ? 0.88 : 0.14 + partialProgress * 0.4}
            className="transition-opacity duration-300"
          />
          <polygon
            points={TRI_B}
            fill="none"
            stroke={color}
            strokeWidth="1.5"
            strokeOpacity={clampedStep >= 2 ? 0.92 : 0.12}
            className="transition-opacity duration-300"
          />

          {/* 6 vertex sigil nodes lighting up sequentially */}
          {HEX_VERTICES.map((pt, idx) => {
            const active = idx < litNodes || isComplete;
            return (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r={active ? 3.5 : 2.1}
                fill={active ? color : 'transparent'}
                stroke={color}
                strokeWidth="1.2"
                strokeOpacity={active ? 1 : 0.35}
                className="transition-all duration-300"
              />
            );
          })}
        </g>

        {/* Inner seal circle */}
        <circle
          cx="60"
          cy="60"
          r="22"
          fill="none"
          stroke={color}
          strokeWidth="1.6"
          strokeDasharray={INNER_CIRC}
          strokeDashoffset={innerOffset}
          transform="rotate(-90 60 60)"
          className="transition-[stroke-dashoffset] duration-300 ease-out"
        />

        {/* Center star burst */}
        <path
          d="M60 44 L64.2 55.8 L76 60 L64.2 64.2 L60 76 L55.8 64.2 L44 60 L55.8 55.8 Z"
          fill={color}
          fillOpacity={isComplete ? 0.95 : 0.18 + ratio * 0.55}
          transform={`translate(60 60) scale(${0.65 + ratio * 0.42}) translate(-60 -60)`}
          className="transition-all duration-300"
        />
        <circle cx="60" cy="60" r="3.4" fill="#FFFDF4" fillOpacity={0.35 + ratio * 0.65} />
      </svg>

      {/* Step readout pill inside bottom corner */}
      <span
        className="absolute -bottom-1 -right-1 font-num text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#231B15] text-[#F7EEDB] border border-[#C9A048]/50 leading-none"
      >
        {clampedStep}/{safeTotal}
      </span>
    </div>
  );
};
