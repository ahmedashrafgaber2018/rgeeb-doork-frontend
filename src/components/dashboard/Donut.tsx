"use client";

import * as React from "react";

export interface DonutProps {
  value: number;
  label: string;
  color: string;
  size?: number;
}

export const Donut = React.memo(function Donut({ value, label, color, size = 112 }: DonutProps) {
  const radius = size * 0.35;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (Math.min(100, Math.max(0, value)) / 100) * circ;
  return (
    <div
      className="relative flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg className="h-full w-full -rotate-90">
        <circle
          cx="50%"
          cy="50%"
          r={radius}
          stroke="var(--muted)"
          strokeWidth={size > 100 ? "10" : "8"}
          fill="none"
        />
        <circle
          cx="50%"
          cy="50%"
          r={radius}
          stroke={color}
          strokeWidth={size > 100 ? "10" : "8"}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-xl font-bold leading-none">{Math.round(value)}%</span>
        <span className="px-2 text-[10px] mt-1 text-muted-foreground leading-tight max-w-[80%]">
          {label}
        </span>
      </div>
    </div>
  );
});
