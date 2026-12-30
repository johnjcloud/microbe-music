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
    <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 shadow-xl backdrop-blur">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            JI Scale Engine
          </h2>
        </div>
        <span className="rounded-full border border-slate-700/80 bg-slate-800/80 px-2.5 py-0.5 font-mono text-xs text-cyan-300">
          {scale.primeLimit}-limit · avg TH {scale.avgTenney.toFixed(2)}
        </span>
      </div>

      {/* Active Scale Name Banner */}
      <div className="mb-4 rounded-xl border border-amber-500/25 bg-gradient-to-r from-amber-500/10 via-slate-950/60 to-cyan-500/10 px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold text-amber-200">
            {activeScaleName}
          </span>
          {activeFamous && (
            <span className="font-mono text-[10px] text-slate-400">
              {activeFamous.era}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-slate-400">
          {activeFamous
            ? activeFamous.flavor
            : `Custom ${scale.size}-note ${scale.mode} scale derived from ${scale.seedRatioStr} in period ${scale.periodStr}.`}
        </p>
      </div>

      {/* Famous Ratio-Derived Scales */}
      <div className="mb-5">
        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-400">
          <BookOpen className="h-3.5 w-3.5 text-cyan-400" />
          Famous Ratio-Derived Scales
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
                className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition cursor-pointer ${
                  active
                    ? "border-amber-400/80 bg-amber-500/15 text-amber-100"
                    : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600 hover:text-white"
                }`}
              >
                <span className="truncate text-xs font-medium">{fs.name}</span>
                <span className="shrink-0 rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                  {fs.seedRatio}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Seed Ratio Input */}
      <div className="mb-4">
        <label className="mb-1.5 block text-xs font-medium text-slate-400">
          Custom Seed Ratio (<span className="font-mono text-slate-300">p:q</span>{" "}
          or <span className="font-mono text-slate-300">p/q</span>)
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={ratioDraft}
            onChange={(e) => applyRatioString(e.target.value)}
            placeholder="3:2"
            aria-label="Seed ratio"
            className="w-28 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-lg font-semibold text-amber-300 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
          />
          {parsedCurrent.ok && (
            <div className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-slate-800 bg-slate-950/60 px-3 py-2 font-mono text-xs text-slate-300">
              <span>
                <span className="text-slate-500">reduced </span>
                <strong className="text-amber-300">{parsedCurrent.ratioStr}</strong>
              </span>
              <span>
                <span className="text-slate-500">cents </span>
                {parsedCurrent.cents?.toFixed(1)}¢
              </span>
              <span>
                <span className="text-slate-500">TH </span>
                {parsedCurrent.tenneyHeight?.toFixed(2)}
              </span>
            </div>
          )}
        </div>
        {ratioError && (
          <p className="mt-1.5 text-xs text-rose-400">{ratioError}</p>
        )}

        {/* Quick Seed Ratio Chips */}
        <div className="mt-2 flex flex-wrap gap-1">
          {presets.map((p) => {
            const active = config.seedRatio === p.ratio;
            return (
              <button
                key={p.ratio}
                type="button"
                title={`${p.name} — ${p.flavor}`}
                onClick={() => applyRatioString(p.ratio)}
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition cursor-pointer ${
                  active
                    ? "border-cyan-400/70 bg-cyan-500/15 text-cyan-200"
                    : "border-slate-800 bg-slate-950/70 text-slate-400 hover:border-slate-600 hover:text-slate-200"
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
        <div className="mb-1.5 text-xs font-medium text-slate-400">
          Derivation Mode
        </div>
        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-1">
          {(
            [
              { id: "generator", label: "Generator Stack", icon: Sliders },
              { id: "lattice", label: "Seeded Lattice", icon: Layers },
              { id: "harmonic", label: "Harmonic Series", icon: Waves },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = config.mode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setMode(id)}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition cursor-pointer ${
                  active
                    ? "bg-cyan-500/20 text-cyan-200 shadow-inner ring-1 ring-cyan-400/40"
                    : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scale Size & Base Frequency */}
      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-slate-400">Scale Size</span>
            <span className="font-mono font-semibold text-cyan-300">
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
            <span className="text-slate-400">Period</span>
            <div className="flex gap-1">
              {(["2:1", "3:1"] as const).map((per) => (
                <button
                  key={per}
                  type="button"
                  onClick={() => onChange({ ...config, period: per })}
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition cursor-pointer ${
                    config.period === per
                      ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-200"
                      : "border-slate-700 bg-slate-950 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {per === "2:1" ? "2:1 Oct" : "3:1 Tritave"}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-xs text-slate-400">Root Hz</span>
            <input
              type="number"
              min={50}
              max={1000}
              step={1}
              value={config.baseHz}
              onChange={(e) =>
                onChange({
                  ...config,
                  baseHz: Math.max(50, Math.min(1000, Number(e.target.value) || 220)),
                })
              }
              className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-xs text-slate-200 outline-none focus:border-cyan-400"
            />
            <div className="flex flex-wrap gap-1">
              {BASE_HZ_PRESETS.slice(0, 3).map((b) => (
                <button
                  key={b.hz}
                  type="button"
                  onClick={() => onChange({ ...config, baseHz: b.hz })}
                  className="rounded border border-slate-800 bg-slate-950 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 hover:border-slate-600 hover:text-slate-200 cursor-pointer"
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Mode-Specific Controls */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
        {config.mode === "lattice" && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-400">Secondary Anchor</span>
              <div className="flex flex-wrap gap-1.5">
                {ANCHOR_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChange({ ...config, anchorRatio: opt.value })}
                    className={`rounded-lg border px-2 py-1 font-mono text-xs transition cursor-pointer ${
                      (config.anchorRatio ?? "3:2") === opt.value
                        ? "border-cyan-400/70 bg-cyan-500/20 text-cyan-200"
                        : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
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
                  <span className="text-slate-400">Min Step Guard</span>
                  <span className="font-mono text-slate-300">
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

              <label className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-900/60 px-3 py-2 text-xs text-slate-300 cursor-pointer">
                <span>Pin reciprocal (1/seed)</span>
                <input
                  type="checkbox"
                  checked={config.includeReciprocal ?? true}
                  onChange={(e) =>
                    onChange({ ...config, includeReciprocal: e.target.checked })
                  }
                  className="h-4 w-4 accent-cyan-400"
                />
              </label>
            </div>
            {scale.meta?.effectiveAnchor && (
              <p className="text-[11px] text-slate-500">
                Active lattice axes:{" "}
                <span className="font-mono text-amber-300">{scale.seedRatioStr}</span>{" "}
                ×{" "}
                <span className="font-mono text-cyan-300">
                  {String(scale.meta.effectiveAnchor)}
                </span>{" "}
                pruned by Tenney consonance.
              </p>
            )}
          </div>
        )}

        {config.mode === "generator" && (
          <div className="space-y-3">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="text-slate-400">
                  Moment of Symmetry (MOS) Sizes for{" "}
                  <span className="font-mono text-amber-300">{scale.seedRatioStr}</span>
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
                          onClick={() => onChange({ ...config, scaleSize: m.size })}
                          className={`rounded-lg border px-2.5 py-1 font-mono text-xs transition cursor-pointer ${
                            active
                              ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                              : "border-slate-700 bg-slate-900 text-slate-300 hover:border-emerald-500/50"
                          }`}
                        >
                          {m.size}{" "}
                          <span className="text-[10px] text-slate-400">
                            ({m.pattern})
                          </span>
                        </button>
                      );
                    })
                ) : (
                  <span className="text-xs text-slate-500">
                    No classic MOS sizes in 5–16 range for this ratio.
                  </span>
                )}
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-400">
                  Undertonal Down-Steps (g⁻ᵏ)
                </span>
                <span className="font-mono text-slate-300">
                  -{effectiveDown} down / +{config.scaleSize - 1 - effectiveDown} up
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
              <span className="text-xs text-slate-400">Spectral Polarity</span>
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
                    className={`rounded-lg border px-2.5 py-1 text-xs transition cursor-pointer ${
                      (config.polarity ?? "otonal") === pol.id
                        ? "border-cyan-400/70 bg-cyan-500/20 text-cyan-200"
                        : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {pol.label}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              Harmonic window anchored at harmonic{" "}
              <span className="font-mono text-cyan-300">
                {String(scale.meta?.harmonicRoot ?? 8)}
              </span>{" "}
              containing <span className="font-mono text-amber-300">{scale.seedRatioStr}</span>.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
