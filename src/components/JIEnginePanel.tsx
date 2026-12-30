"use client";

import React, { useState } from "react";
import { Sliders, Sparkles, Waves, Layers, BookOpen } from "lucide-react";
import { parseRatio } from "@/engine/bridge";
import type {
  FamousScalePreset,
  HarmonicPolarity,
  JIMode,
  JIScale,
  RatioPreset,
  ScaleConfig,
} from "@/engine/types";

interface JIEnginePanelProps {
  config: ScaleConfig;
  scale: JIScale;
  presets: RatioPreset[];
  famousScales: FamousScalePreset[];
  activeFamousId: string | null;
  activeScaleName: string;
  onChange: (next: ScaleConfig) => void;
  onSelectFamousScale: (preset: FamousScalePreset) => void;
}

const ANCHOR_OPTIONS = [
  { value: "3:2", label: "3:2 Fifth" },
  { value: "5:4", label: "5:4 Third" },
  { value: "7:4", label: "7:4 Septimal" },
  { value: "5:3", label: "5:3 Sixth" },
];

const BASE_HZ_PRESETS = [
  { hz: 110, label: "A2 · 110" },
  { hz: 220, label: "A3 · 220" },
  { hz: 261.63, label: "C4 · 261.6" },
  { hz: 432, label: "432" },
  { hz: 440, label: "A4 · 440" },
];

export function JIEnginePanel({
  config,
  scale,
  presets,
  famousScales,
  activeFamousId,
  activeScaleName,
  onChange,
  onSelectFamousScale,
}: JIEnginePanelProps) {
  const [ratioDraft, setRatioDraft] = useState(config.seedRatio);
  const [ratioError, setRatioError] = useState<string | null>(null);
  const [lastSyncedRatio, setLastSyncedRatio] = useState(config.seedRatio);

  if (config.seedRatio !== lastSyncedRatio) {
    setLastSyncedRatio(config.seedRatio);
    setRatioDraft(config.seedRatio);
    setRatioError(null);
  }

  const parsedCurrent = parseRatio(config.seedRatio);
  const activeFamous = famousScales.find((f) => f.id === activeFamousId) ?? null;

  function applyRatioString(val: string) {
    setRatioDraft(val);
    const res = parseRatio(val);
    if (res.ok && res.ratioStr) {
      setRatioError(null);
      setLastSyncedRatio(res.ratioStr);
      onChange({ ...config, seedRatio: res.ratioStr });
    } else {
      setRatioError(res.error ?? "Invalid ratio");
    }
  }

  function setMode(mode: JIMode) {
    onChange({ ...config, mode });
  }

  const maxDown = Math.max(0, config.scaleSize - 1);
  const effectiveDown =
    config.downSteps !== undefined
      ? Math.min(maxDown, config.downSteps)
      : Math.floor((config.scaleSize - 1) / 4);

  return (
    <section className="rounded-2xl border border-[#272B23] bg-[#141612] p-5">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#23271F] pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-[#E5A93C]" />
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A29B8D]">
            01 · JI Scale Engine
          </h2>
        </div>
        <span className="rounded-md border border-[#2A2F26] bg-[#0F110D] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#38D39F]">
          {scale.primeLimit}-limit · TH {scale.avgTenney.toFixed(2)}
        </span>
      </div>

      {/* Active Specimen Scale Plate */}
      <div className="mb-4 rounded-xl border border-[#32362B] bg-[#0F110D] px-4 py-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-serif text-lg font-medium tracking-tight text-[#F2ECE0]">
            {activeScaleName}
          </span>
          {activeFamous && (
            <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider text-[#6E695E]">
              {activeFamous.era}
            </span>
          )}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#A29B8D]">
          {activeFamous
            ? activeFamous.flavor
            : `Custom ${scale.size}-note ${scale.mode} scale derived from ${scale.seedRatioStr} in period ${scale.periodStr}.`}
        </p>
      </div>

      {/* Famous Ratio-Derived Scales */}
      <div className="mb-5">
        <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E695E]">
          <BookOpen className="h-3 w-3 text-[#E5A93C]" />
          Historical &amp; Reference Scales
        </div>
        <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
          {famousScales.map((fs) => {
            const active = fs.id === activeFamousId;
            return (
              <button
                key={fs.id}
                type="button"
                title={fs.flavor}
                onClick={() => onSelectFamousScale(fs)}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition cursor-pointer ${
                  active
                    ? "border-[#E5A93C]/70 bg-[#E5A93C]/12 text-[#F2ECE0]"
                    : "border-[#242820] bg-[#0F110D] text-[#A29B8D] hover:border-[#3A4034] hover:text-[#F2ECE0]"
                }`}
              >
                <span className="truncate text-xs font-medium">{fs.name}</span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums font-semibold ${
                    active
                      ? "bg-[#E5A93C]/20 text-[#E5A93C]"
                      : "bg-[#191C16] text-[#A29B8D]"
                  }`}
                >
                  {fs.seedRatio}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Seed Ratio Input */}
      <div className="mb-4">
        <label className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E695E]">
          Seed Ratio (<span className="font-mono text-[#A29B8D]">p:q</span> or{" "}
          <span className="font-mono text-[#A29B8D]">p/q</span>)
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={ratioDraft}
            onChange={(e) => applyRatioString(e.target.value)}
            placeholder="3:2"
            aria-label="Seed ratio"
            className="w-28 rounded-lg border border-[#32372C] bg-[#0F110D] px-3 py-2 font-mono text-lg font-semibold tabular-nums text-[#E5A93C] outline-none transition focus:border-[#E5A93C]"
          />
          {parsedCurrent.ok && (
            <div className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-[#242820] bg-[#0F110D] px-3 py-2 font-mono text-xs tabular-nums text-[#A29B8D]">
              <span>
                <span className="text-[#6E695E]">red </span>
                <strong className="text-[#E5A93C]">{parsedCurrent.ratioStr}</strong>
              </span>
              <span>
                <span className="text-[#6E695E]">¢ </span>
                {parsedCurrent.cents?.toFixed(1)}
              </span>
              <span>
                <span className="text-[#6E695E]">TH </span>
                {parsedCurrent.tenneyHeight?.toFixed(2)}
              </span>
            </div>
          )}
        </div>
        {ratioError && (
          <p className="mt-1.5 text-xs text-[#E05263]">{ratioError}</p>
        )}

        {/* Quick Ratio Chips */}
        <div className="mt-2 flex flex-wrap gap-1">
          {presets.map((p) => {
            const active = config.seedRatio === p.ratio;
            return (
              <button
                key={p.ratio}
                type="button"
                title={`${p.name} — ${p.flavor}`}
                onClick={() => applyRatioString(p.ratio)}
                className={`rounded border px-2 py-0.5 font-mono text-[11px] tabular-nums transition cursor-pointer ${
                  active
                    ? "border-[#E5A93C]/65 bg-[#E5A93C]/15 text-[#E5A93C]"
                    : "border-[#242820] bg-[#0F110D] text-[#6E695E] hover:border-[#3A4034] hover:text-[#F2ECE0]"
                }`}
              >
                {p.ratio}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="mb-5">
        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E695E]">
          Derivation Mode
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#242820] bg-[#0F110D] p-1">
          {(
            [
              { id: "generator", label: "Generator", icon: Sliders },
              { id: "lattice", label: "Lattice", icon: Layers },
              { id: "harmonic", label: "Harmonic", icon: Waves },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = config.mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`flex items-center justify-center gap-1.5 rounded-md px-2 py-2 text-xs font-medium transition cursor-pointer ${
                  active
                    ? "bg-[#1E221B] text-[#F2ECE0] ring-1 ring-[#38D39F]/50"
                    : "text-[#6E695E] hover:text-[#F2ECE0]"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    active ? "text-[#38D39F]" : ""
                  }`}
                />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scale Size, Period & Root Hz */}
      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-[#A29B8D]">Scale Size</span>
            <span className="font-mono font-semibold tabular-nums text-[#F2ECE0]">
              {config.scaleSize} notes
            </span>
          </div>
          <input
            type="range"
            min={5}
            max={16}
            step={1}
            value={config.scaleSize}
            onChange={(e) =>
              onChange({ ...config, scaleSize: Number(e.target.value) })
            }
            className="w-full cursor-pointer"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-[#A29B8D]">Period</span>
            <div className="flex gap-1">
              {(["2:1", "3:1"] as const).map((per) => (
                <button
                  key={per}
                  type="button"
                  onClick={() => onChange({ ...config, period: per })}
                  className={`rounded border px-2 py-0.5 font-mono text-[11px] tabular-nums transition cursor-pointer ${
                    config.period === per
                      ? "border-[#38D39F]/60 bg-[#38D39F]/15 text-[#38D39F]"
                      : "border-[#272B23] bg-[#0F110D] text-[#6E695E] hover:text-[#F2ECE0]"
                  }`}
                >
                  {per === "2:1" ? "2:1 Oct" : "3:1 Tritave"}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <span className="text-xs text-[#6E695E]">Hz</span>
            <input
              type="number"
              min={50}
              max={1000}
              step={1}
              value={config.baseHz}
              onChange={(e) =>
                onChange({
                  ...config,
                  baseHz: Math.max(
                    50,
                    Math.min(1000, Number(e.target.value) || 220)
                  ),
                })
              }
              className="w-18 rounded-md border border-[#2C3127] bg-[#0F110D] px-2 py-1 font-mono text-xs tabular-nums text-[#F2ECE0] outline-none focus:border-[#E5A93C]"
            />
            <div className="flex flex-wrap gap-1">
              {BASE_HZ_PRESETS.slice(0, 3).map((b) => (
                <button
                  key={b.hz}
                  type="button"
                  onClick={() => onChange({ ...config, baseHz: b.hz })}
                  className="rounded border border-[#242820] bg-[#0F110D] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[#6E695E] hover:border-[#3A4034] hover:text-[#F2ECE0] cursor-pointer"
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mode-Specific Controls */}
      <div className="rounded-xl border border-[#242820] bg-[#0F110D] p-3.5">
        {config.mode === "lattice" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-[#A29B8D]">Secondary Anchor</span>
              <div className="flex flex-wrap gap-1.5">
                {ANCHOR_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      onChange({ ...config, anchorRatio: opt.value })
                    }
                    className={`rounded-md border px-2 py-1 font-mono text-xs tabular-nums transition cursor-pointer ${
                      (config.anchorRatio ?? "3:2") === opt.value
                        ? "border-[#5B9BD5]/70 bg-[#5B9BD5]/15 text-[#F2ECE0]"
                        : "border-[#242820] bg-[#141612] text-[#6E695E] hover:text-[#F2ECE0]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#A29B8D]">Min Step Guard</span>
                  <span className="font-mono tabular-nums text-[#F2ECE0]">
                    {config.minStepCents ?? 35}¢
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={85}
                  step={5}
                  value={config.minStepCents ?? 35}
                  onChange={(e) =>
                    onChange({ ...config, minStepCents: Number(e.target.value) })
                  }
                  className="w-full cursor-pointer"
                />
              </div>

              <label className="flex items-center justify-between gap-2 rounded-lg border border-[#242820] bg-[#141612] px-3 py-2 text-xs text-[#A29B8D] cursor-pointer">
                <span>Pin reciprocal (1/seed)</span>
                <input
                  type="checkbox"
                  checked={config.includeReciprocal ?? true}
                  onChange={(e) =>
                    onChange({ ...config, includeReciprocal: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#38D39F]"
                />
              </label>
            </div>
            {scale.meta?.effectiveAnchor && (
              <p className="text-[11px] text-[#6E695E]">
                Lattice axes:{" "}
                <span className="font-mono text-[#E5A93C]">
                  {scale.seedRatioStr}
                </span>{" "}
                ×{" "}
                <span className="font-mono text-[#5B9BD5]">
                  {String(scale.meta.effectiveAnchor)}
                </span>{" "}
                pruned by Tenney height.
              </p>
            )}
          </div>
        )}

        {config.mode === "generator" && (
          <div className="space-y-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-[#A29B8D]">
                  Moment of Symmetry (MOS) for{" "}
                  <span className="font-mono text-[#E5A93C]">
                    {scale.seedRatioStr}
                  </span>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {scale.mosSizes.length > 0 ? (
                  scale.mosSizes
                    .filter((m) => m.size >= 5 && m.size <= 16)
                    .map((m) => {
                      const active = config.scaleSize === m.size;
                      return (
                        <button
                          key={m.size}
                          type="button"
                          onClick={() =>
                            onChange({ ...config, scaleSize: m.size })
                          }
                          className={`rounded-md border px-2.5 py-1 font-mono text-xs tabular-nums transition cursor-pointer ${
                            active
                              ? "border-[#38D39F]/70 bg-[#38D39F]/15 text-[#38D39F]"
                              : "border-[#272B23] bg-[#141612] text-[#A29B8D] hover:border-[#38D39F]/40 hover:text-[#F2ECE0]"
                          }`}
                        >
                          {m.size}{" "}
                          <span className="text-[10px] opacity-75">
                            ({m.pattern})
                          </span>
                        </button>
                      );
                    })
                ) : (
                  <span className="text-xs text-[#6E695E]">
                    No classic MOS sizes in 5–16 range for this ratio.
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-[#A29B8D]">
                  Undertonal Down-Steps (g⁻ᵏ)
                </span>
                <span className="font-mono tabular-nums text-[#F2ECE0]">
                  -{effectiveDown} / +{config.scaleSize - 1 - effectiveDown}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={maxDown}
                step={1}
                value={effectiveDown}
                onChange={(e) =>
                  onChange({ ...config, downSteps: Number(e.target.value) })
                }
                className="w-full cursor-pointer"
              />
            </div>
          </div>
        )}

        {config.mode === "harmonic" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#A29B8D]">Spectral Polarity</span>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: "otonal", label: "Otonal (Overtones)" },
                    { id: "utonal", label: "Utonal (Undertones)" },
                  ] as { id: HarmonicPolarity; label: string }[]
                ).map((pol) => (
                  <button
                    key={pol.id}
                    type="button"
                    onClick={() => onChange({ ...config, polarity: pol.id })}
                    className={`rounded-md border px-2.5 py-1 text-xs transition cursor-pointer ${
                      (config.polarity ?? "otonal") === pol.id
                        ? "border-[#38D39F]/70 bg-[#38D39F]/15 text-[#38D39F]"
                        : "border-[#242820] bg-[#141612] text-[#6E695E] hover:text-[#F2ECE0]"
                    }`}
                  >
                    {pol.label}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-[#6E695E]">
              Harmonic window anchored at harmonic{" "}
              <span className="font-mono text-[#38D39F]">
                {String(scale.meta?.harmonicRoot ?? 8)}
              </span>{" "}
              containing{" "}
              <span className="font-mono text-[#E5A93C]">
                {scale.seedRatioStr}
              </span>
              .
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
