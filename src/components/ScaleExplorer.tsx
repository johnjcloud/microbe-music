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
import { getSetharesPartials, TIMBRE_KITS, TimbreId } from "@/audio/synth";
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
        <svg
          viewBox="0 0 18 12"
          className="h-3 w-4 stroke-current"
          fill="none"
          strokeWidth="1.6"
        >
          <path d="M1 6 C 3.5 1, 6.5 1, 9 6 C 11.5 11, 14.5 11, 17 6" />
        </svg>
      );
    case "triangle":
      return (
        <svg
          viewBox="0 0 18 12"
          className="h-3 w-4 stroke-current"
          fill="none"
          strokeWidth="1.6"
        >
          <path d="M1 6 L 5 1.5 L 13 10.5 L 17 6" />
        </svg>
      );
    case "sawtooth":
      return (
        <svg
          viewBox="0 0 18 12"
          className="h-3 w-4 stroke-current"
          fill="none"
          strokeWidth="1.6"
        >
          <path d="M1 10 L 9 2 L 9 10 L 17 2" />
        </svg>
      );
    case "square":
      return (
        <svg
          viewBox="0 0 18 12"
          className="h-3 w-4 stroke-current"
          fill="none"
          strokeWidth="1.6"
        >
          <path d="M1 10 L 1 2 L 9 2 L 9 10 L 17 10 L 17 2" />
        </svg>
      );
    default:
      return null;
  }
}

/** Acoustic stain palette mapped strictly to harmonic role */
function roleColor(role: DegreeRole): {
  stroke: string;
  fill: string;
  badge: string;
  padRing: string;
} {
  switch (role) {
    case "tonic":
      return {
        stroke: "#38D39F",
        fill: "#38D39F",
        badge: "bg-[#38D39F]/15 text-[#38D39F] border-[#38D39F]/40",
        padRing: "border-[#38D39F]/40 hover:border-[#38D39F]",
      };
    case "seed":
      return {
        stroke: "#E5A93C",
        fill: "#E5A93C",
        badge: "bg-[#E5A93C]/15 text-[#E5A93C] border-[#E5A93C]/45",
        padRing: "border-[#E5A93C]/45 hover:border-[#E5A93C]",
      };
    case "anchor":
      return {
        stroke: "#5B9BD5",
        fill: "#5B9BD5",
        badge: "bg-[#5B9BD5]/15 text-[#8BC0EE] border-[#5B9BD5]/40",
        padRing: "border-[#5B9BD5]/35 hover:border-[#5B9BD5]",
      };
    case "consonant":
      return {
        stroke: "#7FB59C",
        fill: "#7FB59C",
        badge: "bg-[#7FB59C]/15 text-[#A5D3BD] border-[#7FB59C]/35",
        padRing: "border-[#2B3027] hover:border-[#7FB59C]",
      };
    case "color":
      return {
        stroke: "#B48EAD",
        fill: "#B48EAD",
        badge: "bg-[#B48EAD]/15 text-[#CFB2C9] border-[#B48EAD]/35",
        padRing: "border-[#272B23] hover:border-[#B48EAD]",
      };
    default:
      return {
        stroke: "#E05263",
        fill: "#E05263",
        badge: "bg-[#E05263]/15 text-[#F08693] border-[#E05263]/40",
        padRing: "border-[#272B23] hover:border-[#E05263]",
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
    return "bg-[#38D39F]/35 text-[#F2ECE0] border-[#38D39F] shadow-[0_0_14px_rgba(56,211,159,0.4)] scale-[1.03] z-10";
  }
  if (isLiveDiagonal) {
    return "bg-[#38D39F]/28 text-[#F2ECE0] border-[#38D39F] shadow-[0_0_12px_rgba(56,211,159,0.35)]";
  }
  if (cell.from === cell.to) {
    return "bg-[#141612] text-[#57534A] border-[#21241E]";
  }
  const axisRing = isLiveAxis ? " ring-1 ring-[#38D39F]/40 brightness-125" : "";
  if (cell.wolf) {
    return `bg-[#E05263]/20 text-[#F49AA5] border-[#E05263]/55 hover:bg-[#E05263]/30${axisRing}`;
  }
  if (cell.consonance >= 0.72) {
    return `bg-[#38D39F]/16 text-[#8CE6C6] border-[#38D39F]/35 hover:bg-[#38D39F]/26${axisRing}`;
  }
  if (cell.consonance >= 0.48) {
    return `bg-[#5B9BD5]/15 text-[#A5CCF0] border-[#5B9BD5]/30 hover:bg-[#5B9BD5]/25${axisRing}`;
  }
  if (cell.consonance >= 0.25) {
    return `bg-[#B48EAD]/15 text-[#D8C0D3] border-[#B48EAD]/30 hover:bg-[#B48EAD]/25${axisRing}`;
  }
  return `bg-[#E5A93C]/14 text-[#F0C87A] border-[#E5A93C]/30 hover:bg-[#E5A93C]/24${axisRing}`;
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

  const cx = 115;
  const cy = 115;
  const radius = 82;

  return (
    <section className="rounded-2xl border border-[#272B23] bg-[#141612] p-5">
      {/* Header Row */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#23271F] pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Music className="h-3.5 w-3.5 text-[#38D39F]" />
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A29B8D]">
            02 · Specimen Scope
          </h2>
          <span className="font-serif text-base font-medium text-[#F2ECE0]">
            {scaleName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-[#262A22] bg-[#0F110D] p-0.5 text-xs">
            {[-1, 0, 1].map((oct) => (
              <button
                key={oct}
                type="button"
                onClick={() => setOctaveShift(oct)}
                className={`rounded-md px-2 py-0.5 font-mono tabular-nums transition cursor-pointer ${
                  octaveShift === oct
                    ? "bg-[#1E221B] text-[#E5A93C]"
                    : "text-[#6E695E] hover:text-[#F2ECE0]"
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
                ? "border-[#38D39F]/70 bg-[#38D39F]/18 text-[#38D39F]"
                : "border-[#E5A93C]/50 bg-[#E5A93C]/12 text-[#E5A93C] hover:bg-[#E5A93C]/22"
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
      <div className="mb-5 rounded-xl border border-[#242820] bg-[#0F110D] px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E695E]">
            <AudioLines className="h-3.5 w-3.5 text-[#E5A93C]" />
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
                      ? "border-[#E5A93C]/80 bg-[#E5A93C]/15 text-[#F2ECE0]"
                      : "border-[#242820] bg-[#141612] text-[#A29B8D] hover:border-[#3A4034] hover:text-[#F2ECE0]"
                  }`}
                >
                  <WaveGlyph id={kit.id} />
                  <span>{kit.shortName}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6E695E]">
          <span>{activeTimbreInfo.description}</span>
          {timbre === "sethares" && (
            <div className="flex flex-wrap items-center gap-1 font-mono text-[10px] tabular-nums">
              <span className="text-[#6E695E]">Partials:</span>
              {getSetharesPartials(scale).map((p) => (
                <span
                  key={p.label}
                  className="rounded border border-[#38D39F]/35 bg-[#38D39F]/10 px-1.5 py-0.5 text-[#38D39F]"
                >
                  {p.ratio.toFixed(2)}×
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Top Row: Precision Reticle Pitch Ring + Chords & Cent Strip */}
      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-[230px_1fr]">
        {/* Microscope Reticle Pitch Circle SVG */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#242820] bg-[#0F110D] p-2">
          <svg
            viewBox="0 0 230 230"
            className="h-52 w-52 select-none"
            role="img"
            aria-label="Just Intonation pitch reticle"
          >
            {/* Outer calibrated reticle ticks (12 divisions = 100c steps on 2:1) */}
            {Array.from({ length: 12 }).map((_, idx) => {
              const a = (idx / 12) * Math.PI * 2 - Math.PI / 2;
              const inner = idx % 3 === 0 ? radius - 5 : radius - 3;
              const outer = radius + 4;
              return (
                <line
                  key={idx}
                  x1={cx + Math.cos(a) * inner}
                  y1={cy + Math.sin(a) * inner}
                  x2={cx + Math.cos(a) * outer}
                  y2={cy + Math.sin(a) * outer}
                  stroke={idx % 3 === 0 ? "#474E40" : "#262A22"}
                  strokeWidth={idx % 3 === 0 ? 1.2 : 0.8}
                />
              );
            })}

            {/* Fine crosshairs */}
            <line
              x1={cx - radius + 12}
              y1={cy}
              x2={cx + radius - 12}
              y2={cy}
              stroke="#1C2019"
              strokeWidth={0.75}
            />
            <line
              x1={cx}
              y1={cy - radius + 12}
              x2={cx}
              y2={cy + radius - 12}
              stroke="#1C2019"
              strokeWidth={0.75}
            />

            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="none"
              stroke="#2C3127"
              strokeWidth={1.25}
            />
            <circle
              cx={cx}
              cy={cy}
              r={radius * 0.56}
              fill="none"
              stroke="#1E221A"
              strokeWidth={1}
              strokeDasharray="2.5 3"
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
              fill="rgba(56, 211, 159, 0.055)"
              stroke="rgba(229, 169, 60, 0.35)"
              strokeWidth={1.1}
            />

            {scale.degrees.map((d) => {
              const angle =
                (d.cents / scale.periodCents) * Math.PI * 2 - Math.PI / 2;
              const x = cx + Math.cos(angle) * radius;
              const y = cy + Math.sin(angle) * radius;
              const lx = cx + Math.cos(angle) * (radius + 20);
              const ly = cy + Math.sin(angle) * (radius + 20);
              const active = activeDegrees.has(d.index);
              const colors = roleColor(d.role);
              const nodeR = 4.2 + d.consonance * 3.8;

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
                      r={nodeR + 6.5}
                      fill="#38D39F"
                      opacity={0.32}
                    />
                  )}
                  <circle
                    cx={x}
                    cy={y}
                    r={active ? nodeR + 2 : nodeR}
                    fill={active ? "#F2ECE0" : colors.fill}
                    stroke={active ? "#38D39F" : "#0F110D"}
                    strokeWidth={active ? 2.2 : 1.2}
                  />
                  {scale.size <= 12 && (
                    <text
                      x={lx}
                      y={ly}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      className={`font-mono text-[8.5px] ${
                        active ? "fill-[#F2ECE0] font-bold" : "fill-[#9E9789]"
                      }`}
                    >
                      {d.ratioStr}
                    </text>
                  )}
                </g>
              );
            })}

            <text
              x={cx}
              y={cy - 5}
              textAnchor="middle"
              className="fill-[#E5A93C] font-mono text-sm font-bold"
            >
              {scale.seedRatioStr}
            </text>
            <text
              x={cx}
              y={cy + 11}
              textAnchor="middle"
              className="fill-[#6E695E] font-mono text-[9.5px]"
            >
              {scale.size} deg · {scale.periodStr}
            </text>
          </svg>
        </div>

        {/* Discovered Pure JI Chords + Consonance Cent Strip */}
        <div className="flex flex-col justify-between gap-3">
          <div className="rounded-xl border border-[#242820] bg-[#0F110D] p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#A29B8D]">
                <Sparkles className="h-3 w-3 text-[#E5A93C]" />
                Discovered Pure Chords
              </div>
              <span className="text-[11px] text-[#6E695E]">Click to strum</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {scale.chords.length > 0 ? (
                scale.chords.map((ch, i) => (
                  <button
                    key={`${ch.proportion}-${i}`}
                    type="button"
                    onClick={() => onPlayChord(ch)}
                    className="group flex items-center gap-2 rounded-lg border border-[#272B23] bg-[#141612] px-3 py-1.5 text-left transition hover:border-[#38D39F]/60 hover:bg-[#1B1E18] cursor-pointer"
                  >
                    <div>
                      <div className="font-mono text-xs font-semibold tabular-nums text-[#F2ECE0] group-hover:text-[#38D39F]">
                        {ch.proportion}
                      </div>
                      <div className="font-mono text-[10px] text-[#6E695E]">
                        deg [{ch.degrees.join(",")}]
                      </div>
                    </div>
                    <div
                      className="h-6 w-1 rounded-full bg-[#38D39F]"
                      style={{ opacity: 0.3 + ch.consonance * 0.7 }}
                      title={`Consonance ${(ch.consonance * 100).toFixed(0)}%`}
                    />
                  </button>
                ))
              ) : (
                <span className="text-xs text-[#6E695E]">
                  No wide-spaced triads found for current settings.
                </span>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-[#242820] bg-[#0F110D] p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs text-[#A29B8D]">
              <span className="font-mono text-[11px] tabular-nums">
                Cent Spectrum · 0¢ → {scale.periodCents.toFixed(0)}¢
              </span>
              <span className="font-mono text-[10px] text-[#6E695E]">
                Keys: A–L / Q–Y
              </span>
            </div>
            <div className="relative h-9 w-full rounded-md border border-[#1E221A] bg-[#141612]">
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
                      backgroundColor: active ? "#F2ECE0" : colors.fill,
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
        <div className="inline-flex gap-1 rounded-lg border border-[#242820] bg-[#0F110D] p-1">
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
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                  active
                    ? "bg-[#1E221B] text-[#F2ECE0] ring-1 ring-[#38D39F]/45"
                    : "text-[#6E695E] hover:text-[#F2ECE0]"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 ${active ? "text-[#38D39F]" : ""}`}
                />
                {label}
              </button>
            );
          })}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[11px] tabular-nums ${
            scale.wolfCount > 0
              ? "border-[#E05263]/45 bg-[#E05263]/12 text-[#F49AA5]"
              : "border-[#38D39F]/35 bg-[#38D39F]/10 text-[#38D39F]"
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
                    ? "scale-[0.985] border-[#38D39F] bg-[#38D39F]/20 shadow-[0_0_18px_rgba(56,211,159,0.22)]"
                    : `bg-[#0F110D] ${colors.padRing} hover:bg-[#1B1E18]`
                }`}
              >
                <div className="flex items-start justify-between gap-1">
                  <span className="font-mono text-base font-bold tabular-nums text-[#F2ECE0]">
                    {d.ratioStr}
                  </span>
                  {keyHint && (
                    <span className="rounded border border-[#2C3127] bg-[#141612] px-1.5 py-0.5 font-mono text-[10px] text-[#6E695E]">
                      {keyHint}
                    </span>
                  )}
                </div>

                <div className="mt-2 flex items-center justify-between gap-1 font-mono text-[11px] tabular-nums text-[#A29B8D]">
                  <span>{d.cents.toFixed(1)}¢</span>
                  <span>{displayHz.toFixed(1)} Hz</span>
                </div>

                <div className="mt-2 flex items-center justify-between gap-1">
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-medium capitalize ${colors.badge}`}
                  >
                    {d.role}
                  </span>
                  <span className="font-mono text-[10px] tabular-nums text-[#6E695E]">
                    +{d.stepCents.toFixed(0)}¢
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Tab 2: Pairwise Interval Matrix & Wolf Detector */}
      {activeTab === "matrix" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#242820] bg-[#0F110D] px-3.5 py-2 text-xs">
            {selectedCell ? (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
                <span className="text-[#A29B8D]">
                  {scale.degrees[selectedCell.from]?.ratioStr} →{" "}
                  {scale.degrees[selectedCell.to]?.ratioStr}:
                </span>
                <strong className="text-[#E5A93C]">
                  {selectedCell.ratioStr}
                </strong>
                <span className="text-[#F2ECE0]">
                  {selectedCell.cents.toFixed(1)}¢
                </span>
                <span className="text-[#38D39F]">
                  TH {selectedCell.tenneyHeight.toFixed(2)}
                </span>
                {selectedCell.wolf && (
                  <span className="rounded bg-[#E05263]/20 px-1.5 py-0.5 text-[10px] text-[#F49AA5]">
                    {selectedCell.wolfLabel ?? "Wolf"}
                  </span>
                )}
              </div>
            ) : (
              <span className="text-[#A29B8D]">
                Click any cell to audition that dyad. Sounding notes illuminate
                headers, diagonals, and live chord intersections.
              </span>
            )}
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#242820] bg-[#0F110D] p-2">
            <table className="w-full border-separate border-spacing-1 font-mono text-[10px] tabular-nums">
              <thead>
                <tr>
                  <th className="p-1 text-left text-[#6E695E]">From \ To</th>
                  {scale.degrees.map((d) => {
                    const colActive = activeDegrees.has(d.index);
                    return (
                      <th
                        key={d.index}
                        className={`rounded-md px-1 py-1 text-center font-semibold transition-all ${
                          colActive
                            ? "bg-[#38D39F]/28 text-[#F2ECE0] ring-1 ring-[#38D39F]"
                            : "text-[#E5A93C]"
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
                            ? "bg-[#38D39F]/28 text-[#F2ECE0] ring-1 ring-[#38D39F]"
                            : "text-[#E5A93C]"
                        }`}
                      >
                        {scale.degrees[i]?.ratioStr}
                      </th>
                      {row.map((cell, j) => {
                        const colActive = activeDegrees.has(j);
                        const isLiveDiagonal = i === j && rowActive;
                        const isLiveIntersection =
                          i !== j && rowActive && colActive;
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

      {/* Tab 3: Full Ratio, Consonance & Origin Table */}
      {activeTab === "table" && (
        <div className="overflow-x-auto rounded-xl border border-[#242820] bg-[#0F110D]">
          <table className="w-full text-left font-mono text-xs tabular-nums">
            <thead>
              <tr className="border-b border-[#242820] text-[10px] uppercase tracking-wider text-[#6E695E]">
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
                    className={`border-b border-[#1A1D17] transition-all cursor-pointer ${
                      active
                        ? "bg-[#38D39F]/20 text-[#F2ECE0] shadow-[inset_3px_0_0_#38D39F]"
                        : "text-[#A29B8D] hover:bg-[#191C16]"
                    }`}
                  >
                    <td className="px-3 py-1.5">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`h-2 w-2 rounded-full transition-all ${
                            active
                              ? "bg-[#38D39F] shadow-[0_0_8px_#38D39F]"
                              : "bg-[#262A22]"
                          }`}
                        />
                        <span
                          className={
                            active
                              ? "font-semibold text-[#38D39F]"
                              : "text-[#6E695E]"
                          }
                        >
                          {d.index}
                        </span>
                      </span>
                    </td>
                    <td
                      className={`px-3 py-1.5 font-semibold ${
                        active ? "text-[#F2ECE0]" : "text-[#E5A93C]"
                      }`}
                    >
                      {d.ratioStr}
                    </td>
                    <td className="px-3 py-1.5">{d.cents.toFixed(2)}</td>
                    <td className="px-3 py-1.5 text-[#6E695E]">
                      {d.stepCents.toFixed(1)}¢
                    </td>
                    <td className="px-3 py-1.5">{displayHz.toFixed(2)}</td>
                    <td className="px-3 py-1.5 text-[#38D39F]">
                      {d.tenneyHeight.toFixed(2)}
                    </td>
                    <td className="px-3 py-1.5">{d.primeLimit}-lim</td>
                    <td className="px-3 py-1.5 text-[#6E695E]">{d.origin}</td>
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
