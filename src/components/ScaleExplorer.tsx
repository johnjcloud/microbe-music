"use client";

import React, { useState } from "react";
import {
  Volume2,
  Music,
  Sparkles,
  Grid3X3,
  LayoutGrid,
  Table2,
  AlertTriangle,
  AudioLines,
} from "lucide-react";
import {
  getSetharesPartials,
  TIMBRE_KITS,
  TimbreId,
} from "@/audio/synth";
import type {
  DegreeRole,
  IntervalCell,
  JIScale,
  ScaleChord,
} from "@/engine/types";

interface ScaleExplorerProps {
  scale: JIScale;
  scaleName: string;
  timbre: TimbreId;
  activeDegrees: Set<number>;
  isSweeping: boolean;
  onChangeTimbre: (timbre: TimbreId) => void;
  onPlayDegree: (degreeIndex: number, octaveOffset: number) => void;
  onPlayDyad: (
    fromIndex: number,
    toIndex: number,
    octaveOffset: number,
    wrapSecond: boolean
  ) => void;
  onPlayChord: (chord: ScaleChord) => void;
  onPlayScaleSweep: (octaveOffset: number) => void;
}

type ExplorerTab = "pads" | "matrix" | "table";

const KEY_LABELS = [
  "A",
  "S",
  "D",
  "F",
  "G",
  "H",
  "J",
  "K",
  "L",
  ";",
  "Q",
  "W",
  "E",
  "R",
  "T",
  "Y",
];

function WaveGlyph({ id }: { id: TimbreId }) {
  switch (id) {
    case "sine":
      return (
        <svg viewBox="0 0 18 12" className="h-3 w-4 stroke-current" fill="none" strokeWidth="1.6">
          <path d="M1 6 C 3.5 1, 6.5 1, 9 6 C 11.5 11, 14.5 11, 17 6" />
        </svg>
      );
    case "triangle":
      return (
        <svg viewBox="0 0 18 12" className="h-3 w-4 stroke-current" fill="none" strokeWidth="1.6">
          <path d="M1 6 L 5 1.5 L 13 10.5 L 17 6" />
        </svg>
      );
    case "sawtooth":
      return (
        <svg viewBox="0 0 18 12" className="h-3 w-4 stroke-current" fill="none" strokeWidth="1.6">
          <path d="M1 10 L 9 2 L 9 10 L 17 2" />
        </svg>
      );
    case "square":
      return (
        <svg viewBox="0 0 18 12" className="h-3 w-4 stroke-current" fill="none" strokeWidth="1.6">
          <path d="M1 10 L 1 2 L 9 2 L 9 10 L 17 10 L 17 2" />
        </svg>
      );
    default:
      return null;
  }
}

function roleColor(role: DegreeRole): {
  stroke: string;
  fill: string;
  badge: string;
  padRing: string;
} {
  switch (role) {
    case "tonic":
      return {
        stroke: "#34d399",
        fill: "#10b981",
        badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
        padRing: "border-emerald-500/40 hover:border-emerald-400",
      };
    case "seed":
      return {
        stroke: "#fbbf24",
        fill: "#f59e0b",
        badge: "bg-amber-500/20 text-amber-300 border-amber-500/40",
        padRing: "border-amber-500/50 hover:border-amber-400",
      };
    case "anchor":
      return {
        stroke: "#22d3ee",
        fill: "#06b6d4",
        badge: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",
        padRing: "border-cyan-500/35 hover:border-cyan-400",
      };
    case "consonant":
      return {
        stroke: "#60a5fa",
        fill: "#3b82f6",
        badge: "bg-blue-500/20 text-blue-300 border-blue-500/35",
        padRing: "border-slate-700 hover:border-blue-400",
      };
    case "color":
      return {
        stroke: "#a78bfa",
        fill: "#8b5cf6",
        badge: "bg-violet-500/20 text-violet-300 border-violet-500/35",
        padRing: "border-slate-800 hover:border-violet-400",
      };
    default:
      return {
        stroke: "#fb7185",
        fill: "#f43f5e",
        badge: "bg-rose-500/20 text-rose-300 border-rose-500/35",
        padRing: "border-slate-800 hover:border-rose-400",
      };
  }
}

function cellHeatClass(
  cell: IntervalCell,
  isLiveDiagonal: boolean,
  isLiveIntersection: boolean,
  isLiveAxis: boolean
): string {
  if (isLiveIntersection) {
    return "bg-cyan-400/35 text-white border-cyan-300 shadow-[0_0_16px_rgba(34,211,238,0.45)] scale-[1.03] z-10";
  }
  if (isLiveDiagonal) {
    return "bg-cyan-500/30 text-white border-cyan-300 shadow-[0_0_14px_rgba(34,211,238,0.4)]";
  }
  if (cell.from === cell.to) {
    return "bg-slate-900/70 text-slate-600 border-slate-800/70";
  }
  const axisRing = isLiveAxis ? " ring-1 ring-cyan-400/40 brightness-125" : "";
  if (cell.wolf) {
    return `bg-rose-500/25 text-rose-200 border-rose-500/60 hover:bg-rose-500/35${axisRing}`;
  }
  if (cell.consonance >= 0.72) {
    return `bg-emerald-500/20 text-emerald-200 border-emerald-500/40 hover:bg-emerald-500/30${axisRing}`;
  }
  if (cell.consonance >= 0.48) {
    return `bg-cyan-500/15 text-cyan-200 border-cyan-500/30 hover:bg-cyan-500/25${axisRing}`;
  }
  if (cell.consonance >= 0.25) {
    return `bg-violet-500/15 text-violet-200 border-violet-500/30 hover:bg-violet-500/25${axisRing}`;
  }
  return `bg-amber-500/15 text-amber-200 border-amber-500/30 hover:bg-amber-500/25${axisRing}`;
}

export function ScaleExplorer({
  scale,
  scaleName,
  timbre,
  activeDegrees,
  isSweeping,
  onChangeTimbre,
  onPlayDegree,
  onPlayDyad,
  onPlayChord,
  onPlayScaleSweep,
}: ScaleExplorerProps) {
  const [octaveShift, setOctaveShift] = useState(0);
  const [activeTab, setActiveTab] = useState<ExplorerTab>("pads");
  const [selectedCell, setSelectedCell] = useState<IntervalCell | null>(null);

  const activeTimbreInfo =
    TIMBRE_KITS.find((k) => k.id === timbre) ?? TIMBRE_KITS[0];

  const cx = 110;
  const cy = 110;
  const radius = 80;

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 shadow-xl backdrop-blur">
      {/* Header Row */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Music className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            Scale Explorer
          </h2>
          <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-200">
            {scaleName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-xs">
            {[-1, 0, 1].map((oct) => (
              <button
                key={oct}
                type="button"
                onClick={() => setOctaveShift(oct)}
                className={`rounded-md px-2 py-0.5 font-mono transition cursor-pointer ${
                  octaveShift === oct
                    ? "bg-slate-800 text-cyan-300"
                    : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {oct === 0 ? "0" : oct > 0 ? `+${oct}` : oct} oct
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onPlayScaleSweep(octaveShift)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
              isSweeping
                ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                : "border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
            }`}
          >
            <Volume2
              className={`h-3.5 w-3.5 ${isSweeping ? "animate-pulse" : ""}`}
            />
            {isSweeping ? "Sweeping…" : "Sweep Scale"}
          </button>
        </div>
      </div>

      {/* Sound Tone / Waveform Control Bar (proximate to Scale Explorer) */}
      <div className="mb-5 rounded-xl border border-slate-800/90 bg-slate-950/75 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
            <AudioLines className="h-3.5 w-3.5 text-amber-400" />
            Tone
          </span>

          <div className="flex flex-wrap gap-1.5">
            {TIMBRE_KITS.map((kit) => {
              const active = kit.id === timbre;
              return (
                <button
                  key={kit.id}
                  type="button"
                  title={kit.description}
                  onClick={() => onChangeTimbre(kit.id)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition cursor-pointer ${
                    active
                      ? "border-amber-400/80 bg-amber-500/20 text-amber-100 shadow-[0_0_12px_rgba(245,158,11,0.18)]"
                      : "border-slate-800 bg-slate-900/90 text-slate-400 hover:border-slate-600 hover:text-slate-200"
                  }`}
                >
                  <WaveGlyph id={kit.id} />
                  <span>{kit.shortName}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <span>{activeTimbreInfo.description}</span>
          {timbre === "sethares" && (
            <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
              <span className="text-slate-500">Partials:</span>
              {getSetharesPartials(scale).map((p) => (
                <span
                  key={p.label}
                  className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-cyan-200"
                >
                  {p.ratio.toFixed(2)}×
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Row: Pitch Ring + Chords */}
      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-[220px_1fr]">
        {/* Pitch Circle SVG */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800/80 bg-slate-950/70 p-2">
          <svg
            viewBox="0 0 220 220"
            className="h-48 w-48 select-none"
            role="img"
            aria-label="Just Intonation pitch ring"
          >
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="#1e293b"
              strokeWidth={1.5}
            />
            <circle
              cx={cx}
              cy={cy}
              r={radius * 0.55}
              fill="none"
              stroke="#0f172a"
              strokeWidth={1}
              strokeDasharray="3 3"
            />

            <polygon
              points={scale.degrees
                .map((d) => {
                  const angle =
                    (d.cents / scale.periodCents) * Math.PI * 2 - Math.PI / 2;
                  const x = cx + Math.cos(angle) * radius;
                  const y = cy + Math.sin(angle) * radius;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(" ")}
              fill="rgba(34, 211, 238, 0.06)"
              stroke="rgba(34, 211, 238, 0.25)"
              strokeWidth={1}
            />

            {scale.degrees.map((d) => {
              const angle =
                (d.cents / scale.periodCents) * Math.PI * 2 - Math.PI / 2;
              const x = cx + Math.cos(angle) * radius;
              const y = cy + Math.sin(angle) * radius;
              const lx = cx + Math.cos(angle) * (radius + 19);
              const ly = cy + Math.sin(angle) * (radius + 19);
              const active = activeDegrees.has(d.index);
              const colors = roleColor(d.role);
              const nodeR = 4.5 + d.consonance * 4;

              return (
                <g
                  key={d.index}
                  className="cursor-pointer"
                  onClick={() => onPlayDegree(d.index, octaveShift)}
                >
                  {active && (
                    <circle
                      cx={x}
                      cy={y}
                      r={nodeR + 6}
                      fill={colors.fill}
                      opacity={0.35}
                    />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={active ? nodeR + 2 : nodeR}
                    fill={active ? "#ffffff" : colors.fill}
                    stroke={colors.stroke}
                    strokeWidth={active ? 2.5 : 1.5}
                  />
                  {scale.size <= 12 && (
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className="fill-slate-400 font-mono text-[8.5px]"
                    >
                      {d.ratioStr}
                    </text>
                  )}
                </g>
              );
            })}

            <text
              x={cx}
              y={cy - 6}
              textAnchor="middle"
              className="fill-amber-300 font-mono text-sm font-bold"
            >
              {scale.seedRatioStr}
            </text>
            <text
              x={cx}
              y={cy + 10}
              textAnchor="middle"
              className="fill-slate-500 font-mono text-[9.5px]"
            >
              {scale.size} notes · {scale.periodStr}
            </text>
          </svg>
        </div>

        {/* Discovered Pure JI Chords + Consonance Cent Strip */}
        <div className="flex flex-col justify-between gap-3">
          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300">
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                Discovered Pure Chords
              </div>
              <span className="text-[11px] text-slate-500">Click to strum</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {scale.chords.length > 0 ? (
                scale.chords.map((ch, i) => (
                  <button
                    key={`${ch.proportion}-${i}`}
                    type="button"
                    onClick={() => onPlayChord(ch)}
                    className="group flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1.5 text-left transition hover:border-cyan-400/60 hover:bg-slate-800/90 cursor-pointer"
                  >
                    <div>
                      <div className="font-mono text-xs font-semibold text-cyan-200 group-hover:text-white">
                        {ch.proportion}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        deg [{ch.degrees.join(", ")}]
                      </div>
                    </div>
                    <div
                      className="h-6 w-1 rounded-full bg-emerald-400/70"
                      style={{ opacity: 0.35 + ch.consonance * 0.65 }}
                      title={`Consonance ${(ch.consonance * 100).toFixed(0)}%`}
                    />
                  </button>
                ))
              ) : (
                <span className="text-xs text-slate-500">
                  No wide-spaced triads found for current settings.
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
              <span>
                Cent Distribution (0¢ → {scale.periodCents.toFixed(0)}¢)
              </span>
              <span className="text-[11px] text-slate-500">
                Keys: A–L / Q–Y
              </span>
            </div>
            <div className="relative h-8 w-full rounded-lg bg-slate-900/90">
              {scale.degrees.map((d) => {
                const leftPct = (d.cents / scale.periodCents) * 100;
                const active = activeDegrees.has(d.index);
                const colors = roleColor(d.role);
                return (
                  <button
                    key={d.index}
                    type="button"
                    onClick={() => onPlayDegree(d.index, octaveShift)}
                    title={`${d.ratioStr} (${d.cents.toFixed(1)}¢)`}
                    style={{
                      left: `${leftPct}%`,
                      height: `${35 + d.consonance * 65}%`,
                      backgroundColor: active ? "#ffffff" : colors.fill,
                    }}
                    className="absolute bottom-0 w-2 -translate-x-1/2 rounded-t transition-all hover:w-3 cursor-pointer"
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* View Tabs: Pads | Interval Matrix (Wolf Detector) | Ratio Table */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex gap-1 rounded-xl border border-slate-800 bg-slate-950/80 p-1">
          {(
            [
              { id: "pads", label: "Playable Pads", icon: LayoutGrid },
              { id: "matrix", label: "Interval Matrix", icon: Grid3X3 },
              { id: "table", label: "Ratio Table", icon: Table2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  active
                    ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[11px] ${
            scale.wolfCount > 0
              ? "border-rose-500/40 bg-rose-500/15 text-rose-200"
              : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300"
          }`}
        >
          {scale.wolfCount > 0 && <AlertTriangle className="h-3 w-3" />}
          {scale.wolfCount === 0
            ? "0 wolf intervals"
            : `${scale.wolfCount} wolf interval${scale.wolfCount === 1 ? "" : "s"}`}
        </span>
      </div>

      {/* Tab 1: Playable Pad Grid */}
      {activeTab === "pads" && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {scale.degrees.map((d) => {
            const active = activeDegrees.has(d.index);
            const colors = roleColor(d.role);
            const displayHz = d.hz * Math.pow(scale.periodFloat, octaveShift);
            const keyHint = KEY_LABELS[d.index];

            return (
              <button
                key={d.index}
                type="button"
                onMouseDown={() => onPlayDegree(d.index, octaveShift)}
                className={`relative flex flex-col justify-between rounded-xl border p-3 text-left transition-all cursor-pointer select-none ${
                  active
                    ? "scale-[0.98] border-cyan-300 bg-cyan-500/25 shadow-[0_0_20px_rgba(34,211,238,0.28)]"
                    : `bg-slate-950/80 ${colors.padRing} hover:bg-slate-900`
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <span className="font-mono text-base font-bold text-slate-100">
                    {d.ratioStr}
                  </span>
                  {keyHint && (
                    <span className="rounded border border-slate-700/80 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                      {keyHint}
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-center justify-between gap-1 font-mono text-[11px] text-slate-400">
                  <span>{d.cents.toFixed(1)}¢</span>
                  <span>{displayHz.toFixed(1)} Hz</span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-1">
                  <span
                    className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium capitalize ${colors.badge}`}
                  >
                    {d.role}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">
                    +{d.stepCents.toFixed(0)}¢
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Tab 2: Pairwise Interval Matrix & Wolf Detector (with live active-note glow) */}
      {activeTab === "matrix" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/70 px-3.5 py-2 text-xs">
            {selectedCell ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono">
                <span className="text-slate-400">
                  {scale.degrees[selectedCell.from]?.ratioStr} →{" "}
                  {scale.degrees[selectedCell.to]?.ratioStr}:
                </span>
                <strong className="text-amber-300">
                  {selectedCell.ratioStr}
                </strong>
                <span className="text-slate-300">
                  {selectedCell.cents.toFixed(1)}¢
                </span>
                <span className="text-cyan-300">
                  TH {selectedCell.tenneyHeight.toFixed(2)}
                </span>
                {selectedCell.wolf && (
                  <span className="rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] text-rose-200">
                    {selectedCell.wolfLabel ?? "Wolf"}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-slate-400">
                Click any cell to audition that dyad. Active sweep &amp; generated
                notes illuminate matching headers, diagonals, and live chord intersections.
              </span>
            )}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/80 p-2">
            <table className="w-full border-separate border-spacing-1 font-mono text-[10px]">
              <thead>
                <tr>
                  <th className="p-1 text-left text-slate-500">From \ To</th>
                  {scale.degrees.map((d) => {
                    const colActive = activeDegrees.has(d.index);
                    return (
                      <th
                        key={d.index}
                        className={`rounded-md px-1 py-1 text-center font-semibold transition-all ${
                          colActive
                            ? "bg-cyan-500/30 text-white ring-1 ring-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.35)]"
                            : "text-amber-300"
                        }`}
                      >
                        {d.ratioStr}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {scale.intervalMatrix.map((row, i) => {
                  const rowActive = activeDegrees.has(i);
                  return (
                    <tr key={i}>
                      <th
                        className={`rounded-md px-1.5 py-1 text-left font-semibold whitespace-nowrap transition-all ${
                          rowActive
                            ? "bg-cyan-500/30 text-white ring-1 ring-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.35)]"
                            : "text-amber-300"
                        }`}
                      >
                        {scale.degrees[i]?.ratioStr}
                      </th>
                      {row.map((cell, j) => {
                        const colActive = activeDegrees.has(j);
                        const isLiveDiagonal = i === j && rowActive;
                        const isLiveIntersection = i !== j && rowActive && colActive;
                        const isLiveAxis = rowActive || colActive;

                        return (
                          <td key={j} className="p-0">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCell(cell);
                                if (i === j) {
                                  onPlayDegree(i, octaveShift);
                                } else {
                                  onPlayDyad(i, j, octaveShift, j < i);
                                }
                              }}
                              title={`${scale.degrees[i]?.ratioStr} → ${scale.degrees[j]?.ratioStr} = ${cell.ratioStr} (${cell.cents.toFixed(1)}¢, TH ${cell.tenneyHeight.toFixed(2)})${cell.wolf ? ` — ${cell.wolfLabel}` : ""}`}
                              className={`flex w-full min-w-[46px] flex-col items-center justify-center rounded-md border px-1 py-1.5 leading-tight transition-all cursor-pointer ${cellHeatClass(
                                cell,
                                isLiveDiagonal,
                                isLiveIntersection,
                                isLiveAxis
                              )}`}
                            >
                              <span className="truncate font-semibold">
                                {cell.ratioStr.length > 7
                                  ? `${cell.cents.toFixed(0)}¢`
                                  : cell.ratioStr}
                              </span>
                              <span className="text-[9px] opacity-75">
                                {cell.wolf ? "WOLF" : `${cell.cents.toFixed(0)}¢`}
                              </span>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Full Ratio, Consonance & Origin Table (with live active-note row glow) */}
      {activeTab === "table" && (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/80">
          <table className="w-full text-left font-mono text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">Ratio</th>
                <th className="px-3 py-2">Cents</th>
                <th className="px-3 py-2">Step</th>
                <th className="px-3 py-2">Hz</th>
                <th className="px-3 py-2">Tenney</th>
                <th className="px-3 py-2">Limit</th>
                <th className="px-3 py-2">Origin</th>
              </tr>
            </thead>
            <tbody>
              {scale.degrees.map((d) => {
                const active = activeDegrees.has(d.index);
                const displayHz = d.hz * Math.pow(scale.periodFloat, octaveShift);
                return (
                  <tr
                    key={d.index}
                    onClick={() => onPlayDegree(d.index, octaveShift)}
                    className={`border-b border-slate-900/80 transition-all cursor-pointer ${
                      active
                        ? "bg-cyan-500/25 text-white shadow-[inset_3px_0_0_#22d3ee]"
                        : "text-slate-300 hover:bg-slate-900"
                    }`}
                  >
                    <td className="px-3 py-1.5">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 rounded-full transition-all ${
                            active
                              ? "bg-cyan-300 shadow-[0_0_8px_#22d3ee]"
                              : "bg-slate-800"
                          }`}
                        />
                        <span className={active ? "text-cyan-200 font-semibold" : "text-slate-500"}>
                          {d.index}
                        </span>
                      </span>
                    </td>
                    <td
                      className={`px-3 py-1.5 font-semibold ${
                        active ? "text-white" : "text-amber-300"
                      }`}
                    >
                      {d.ratioStr}
                    </td>
                    <td className="px-3 py-1.5">{d.cents.toFixed(2)}</td>
                    <td className="px-3 py-1.5 text-slate-400">
                      {d.stepCents.toFixed(1)}¢
                    </td>
                    <td className="px-3 py-1.5">{displayHz.toFixed(2)}</td>
                    <td className="px-3 py-1.5 text-cyan-300">
                      {d.tenneyHeight.toFixed(2)}
                    </td>
                    <td className="px-3 py-1.5">{d.primeLimit}-lim</td>
                    <td className="px-3 py-1.5 text-slate-400">{d.origin}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
