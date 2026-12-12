import React, { useMemo } from 'react';
import { evaluateSpring } from '../engine/springPhysics';

interface SpringCurvePreviewProps {
  stiffness: number;
  damping: number;
  accent: string;
}

export const SpringCurvePreview: React.FC<SpringCurvePreviewProps> = ({
  stiffness,
  damping,
  accent,
}) => {
  const { pathD, areaD, overshootPct } = useMemo(() => {
    const width = 220;
    const height = 64;
    const padX = 8;
    const padTop = 14;
    const padBottom = 10;
    const baselineY = height - padBottom;
    const targetY = padTop + 10;
    const spanY = baselineY - targetY;

    const samples = 64;
    const pts: Array<[number, number]> = [];
    let maxVal = 1;

    for (let i = 0; i <= samples; i++) {
      const t = (i / samples) * 1.1; // 1.1s horizon
      const val = evaluateSpring(t, stiffness, damping, 1);
      if (val > maxVal) maxVal = val;
      const x = padX + (i / samples) * (width - padX * 2);
      const y = baselineY - val * spanY;
      pts.push([x, y]);
    }

    const d = pts
      .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
      .join(' ');
    const area = `${d} L${pts[pts.length - 1][0].toFixed(1)},${baselineY} L${pts[0][0].toFixed(1)},${baselineY} Z`;

    return {
      pathD: d,
      areaD: area,
      overshootPct: Math.max(0, Math.round((maxVal - 1) * 100)),
    };
  }, [stiffness, damping]);

  return (
    <div className="spring-curve-card">
      <div className="spring-curve-header">
        <span className="spring-curve-title">Spring Response</span>
        <span className="spring-curve-badge">
          {overshootPct > 1 ? `${overshootPct}% overshoot` : 'Critically damped'}
        </span>
      </div>
      <svg
        viewBox="0 0 220 64"
        className="spring-curve-svg"
        aria-label="Spring physics response curve"
      >
        <defs>
          <linearGradient id="springAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.0" />
          </linearGradient>
        </defs>
        <line
          x1="8"
          y1="24"
          x2="212"
          y2="24"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeDasharray="3 3"
          strokeWidth="1"
        />
        <path d={areaD} fill="url(#springAreaGrad)" />
        <path
          d={pathD}
          fill="none"
          stroke={accent}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
};
