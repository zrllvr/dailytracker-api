import React, { useLayoutEffect, useRef, useState } from 'react';

interface CircularProgressProps {
  value: number;
  max: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColorClass?: string;
  shape?: 'circle' | 'heart';
  children?: React.ReactNode;
}

// Balanced, roomy heart outline starting smoothly from top center cleft (130, 46)
// with wide lobes and generous interior breathing room for large centered typography.
const HEART_PATH =
  'M 130 46 C 144 20 174 14 202 22 C 232 31 246 62 244 96 C 241 142 196 182 134 220 C 131 222 129 222 126 220 C 64 182 19 142 16 96 C 14 62 28 31 58 22 C 86 14 116 20 130 46 Z';

export function CircularProgress({
  value,
  max,
  size = 204,
  strokeWidth = 14,
  color = '#10B981',
  trackColorClass = 'stroke-slate-200 dark:stroke-[#2E3542]',
  shape = 'circle',
  children,
}: CircularProgressProps) {
  const safeMax = max > 0 ? max : 1;
  const ratio = Math.max(0, Math.min(1, value / safeMax));
  const heartRef = useRef<SVGPathElement | null>(null);
  const [heartLength, setHeartLength] = useState(660);

  useLayoutEffect(() => {
    if (shape === 'heart' && heartRef.current) {
      const measured = heartRef.current.getTotalLength();
      if (Number.isFinite(measured) && measured > 0) {
        setHeartLength(measured);
      }
    }
  }, [shape]);

  if (shape === 'heart') {
    const dashOffset = heartLength * (1 - ratio);
    const hasProgress = ratio > 0.002;
    const width = Math.round(size * 1.16);
    const height = Math.round(size * 1.04);

    return (
      <div
        className="relative inline-flex items-center justify-center shrink-0"
        style={{ width, height }}
      >
        <svg
          width={width}
          height={height}
          viewBox="0 0 260 236"
          className="overflow-visible"
          aria-hidden="true"
        >
          <path
            ref={heartRef}
            d={HEART_PATH}
            fill="none"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={trackColorClass}
          />
          {hasProgress && (
            <path
              d={HEART_PATH}
              fill="none"
              stroke={color}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray={heartLength}
              strokeDashoffset={dashOffset}
              style={{
                transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5 pt-4 pb-6">
          {children}
        </div>
      </div>
    );
  }

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference * (1 - ratio);
  const hasProgress = ratio > 0.002;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={strokeWidth}
          className={trackColorClass}
        />
        {hasProgress && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            style={{
              transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
        {children}
      </div>
    </div>
  );
}

interface ConcentricMacrosProgressProps {
  protein: number;
  proteinGoal: number;
  carbs: number;
  carbsGoal: number;
  fat: number;
  fatGoal: number;
  title: string;
  subtitle: string;
  subtitleClassName?: string;
  size?: number;
}

export function ConcentricMacrosProgress({
  protein,
  proteinGoal,
  carbs,
  carbsGoal,
  fat,
  fatGoal,
  title,
  subtitle,
  subtitleClassName,
  size = 244,
}: ConcentricMacrosProgressProps) {
  const cx = size / 2;
  const cy = size / 2;
  const strokeWidth = 14;
  const rings = [
    {
      key: 'protein',
      r: size / 2 - 12,
      val: protein,
      max: proteinGoal,
      color: '#1D9BF0',
    },
    {
      key: 'carbs',
      r: size / 2 - 31,
      val: carbs,
      max: carbsGoal,
      color: '#22C55E',
    },
    {
      key: 'fat',
      r: size / 2 - 50,
      val: fat,
      max: fatGoal,
      color: '#F5B700',
    },
  ];

  const innerDiscR = Math.max(44, size / 2 - 66);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={cx}
          cy={cy}
          r={innerDiscR}
          className="fill-slate-100/90 dark:fill-[#222731]"
        />
        {rings.map((ring) => {
          const circumference = 2 * Math.PI * ring.r;
          const ratio = Math.max(0, Math.min(1, ring.val / Math.max(1, ring.max)));
          const dashOffset = circumference * (1 - ratio);
          const hasProgress = ratio > 0.002;
          return (
            <g key={ring.key}>
              <circle
                cx={cx}
                cy={cy}
                r={ring.r}
                fill="none"
                strokeWidth={strokeWidth}
                className="stroke-slate-200 dark:stroke-[#2D333E]"
              />
              {hasProgress && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={ring.r}
                  fill="none"
                  stroke={ring.color}
                  strokeWidth={strokeWidth}
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  style={{
                    transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                />
              )}
            </g>
          );
        })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6">
        <span className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-tight">
          {title}
        </span>
        <span
          className={`text-[11px] font-semibold mt-1 ${
            subtitleClassName ?? 'text-[#64748B] dark:text-[#94A3B8]'
          }`}
        >
          {subtitle}
        </span>
      </div>
    </div>
  );
}

