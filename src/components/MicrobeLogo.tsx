"use client";

import React, { useMemo } from "react";

interface MicrobeLogoProps {
  /** Active seed ratio string like "3:2", "5:4", "7:4" */
  ratioStr?: string;
  size?: number;
  isPlaying?: boolean;
}

function parseSmallPair(ratioStr: string): [number, number] {
  const parts = ratioStr.split(/[:/]/).map((s) => Number.parseInt(s.trim(), 10));
  let p = Number.isFinite(parts[0]) && parts[0] > 0 ? parts[0] : 3;
  let q = Number.isFinite(parts[1]) && parts[1] > 0 ? parts[1] : 2;
  // Cap complexity so the SVG organism stays sculptural even for huge ratios
  while (p > 13 || q > 13) {
    p = Math.max(1, Math.round(p / 2));
    q = Math.max(1, Math.round(q / 2));
  }
  if (p === q) return [3, 2];
  return [p, q];
}

/**
 * Living Lissajous Microbe emblem:
 * Plots the exact harmonic curve x(t) = sin(p*t + pi/4), y(t) = sin(q*t)
 * inside a calibrated microscope reticle ring. Morphs live with the user's seed ratio.
 */
export function MicrobeLogo({
  ratioStr = "3:2",
  size = 44,
  isPlaying = false,
}: MicrobeLogoProps) {
  const { pathD, nuclei } = useMemo(() => {
    const [p, q] = parseSmallPair(ratioStr);
    const cx = 32;
    const cy = 32;
    const r = 17.5;
    const steps = 160;
    const phase = Math.PI / 4;

    const pts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * Math.PI * 2;
      const x = cx + Math.sin(p * t + phase) * r;
      const y = cy + Math.sin(q * t) * r;
      pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`);
    }

    // Place 3 cellular nuclei along the curve
    const nucAngles = [0.2, 2.3, 4.4];
    const nucs = nucAngles.map((t) => ({
      x: cx + Math.sin(p * t + phase) * r,
      y: cy + Math.sin(q * t) * r,
    }));

    return { pathD: `${pts.join(" ")} Z`, nuclei: nucs };
  }, [ratioStr]);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      role="img"
      aria-label={`Microbe Music ${ratioStr} Lissajous mark`}
      className="shrink-0 select-none"
    >
      {/* Outer anodized microscope lens rim */}
      <circle
        cx="32"
        cy="32"
        r="30"
        fill="#0F110D"
        stroke="#2E3429"
        strokeWidth="1.25"
      />

      {/* Calibrated specimen reticle ticks (12 divisions) */}
      {Array.from({ length: 12 }).map((_, i) => {
        const a = (i / 12) * Math.PI * 2;
        const inner = i % 3 === 0 ? 24.5 : 26.5;
        const outer = 29;
        return (
          <line
            key={i}
            x1={32 + Math.cos(a) * inner}
            y1={32 + Math.sin(a) * inner}
            x2={32 + Math.cos(a) * outer}
            y2={32 + Math.sin(a) * outer}
            stroke={i % 3 === 0 ? "#525A4B" : "#2D3228"}
            strokeWidth={i % 3 === 0 ? "1.1" : "0.75"}
          />
        );
      })}

      {/* Cellular membrane halo */}
      <circle
        cx="32"
        cy="32"
        r="22.5"
        stroke={isPlaying ? "#38D39F" : "#38D39F"}
        strokeOpacity={isPlaying ? "0.45" : "0.22"}
        strokeWidth="1"
        strokeDasharray="2.5 2.5"
      />

      {/* Live p:q Lissajous harmonic organism */}
      <path
        d={pathD}
        stroke="#E5A93C"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="#38D39F"
        fillOpacity={isPlaying ? "0.14" : "0.07"}
      />

      {/* Cellular nuclei nodes */}
      {nuclei.map((n, idx) => (
        <circle
          key={idx}
          cx={n.x}
          cy={n.y}
          r={idx === 0 ? "2.4" : "1.8"}
          fill={idx === 0 ? "#38D39F" : "#F2ECE0"}
          stroke="#0F110D"
          strokeWidth="0.7"
        />
      ))}
    </svg>
  );
}
