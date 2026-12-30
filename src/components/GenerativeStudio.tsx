"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Play,
  Square,
  Dices,
  Download,
  AudioWaveform,
  RotateCcw,
  Volume2,
  Loader2,
} from "lucide-react";
import type { GenParams, StyleId, StyleInfo } from "@/engine/types";

interface GenerativeStudioProps {
  styles: StyleInfo[];
  selectedStyle: StyleId;
  bpm: number;
  params: GenParams;
  volume: number;
  isPlaying: boolean;
  barBeat: { bar: number; beat: number };
  analyser: AnalyserNode | null;
  onSelectStyle: (style: StyleInfo) => void;
  onChangeBpm: (bpm: number) => void;
  onChangeParams: (next: GenParams) => void;
  onChangeVolume: (vol: number) => void;
  onTogglePlay: () => void;
  onExportWav: (bars: number) => Promise<string>;
}

export function GenerativeStudio({
  styles,
  selectedStyle,
  bpm,
  params,
  volume,
  isPlaying,
  barBeat,
  analyser,
  onSelectStyle,
  onChangeBpm,
  onChangeParams,
  onChangeVolume,
  onTogglePlay,
  onExportWav,
}: GenerativeStudioProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [exportBars, setExportBars] = useState(8);
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const activeStyleInfo = styles.find((s) => s.id === selectedStyle) ?? styles[0];

  // Live waveform visualizer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext("2d");
    if (!ctx2d) return;

    let rafId = 0;
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx2d.clearRect(0, 0, w, h);

      // Center baseline
      ctx2d.strokeStyle = "rgba(51, 65, 85, 0.5)";
      ctx2d.lineWidth = 1;
      ctx2d.beginPath();
      ctx2d.moveTo(0, h / 2);
      ctx2d.lineTo(w, h / 2);
      ctx2d.stroke();

      if (analyser && data) {
        analyser.getByteTimeDomainData(data);
        ctx2d.strokeStyle = isPlaying ? "#22d3ee" : "#64748b";
        ctx2d.lineWidth = 2;
        ctx2d.beginPath();
        const slice = w / data.length;
        for (let i = 0; i < data.length; i++) {
          const v = data[i] / 128.0;
          const y = (v * h) / 2;
          if (i === 0) ctx2d.moveTo(0, y);
          else ctx2d.lineTo(i * slice, y);
        }
        ctx2d.stroke();
      }
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [analyser, isPlaying]);

  async function handleExport() {
    if (exporting) return;
    setExporting(true);
    setExportNotice(null);
    try {
      const msg = await onExportWav(exportBars);
      setExportNotice(msg);
    } catch (err) {
      setExportNotice(
        err instanceof Error ? `Export failed: ${err.message}` : "Export failed"
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 shadow-xl backdrop-blur">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AudioWaveform className="h-4 w-4 text-emerald-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            ClojureScript Generative Engine
          </h2>
        </div>
        <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-300">
          {isPlaying
            ? `BAR ${barBeat.bar} · BEAT ${barBeat.beat}`
            : "STANDBY"}
        </span>
      </div>

      {/* Style Selector Grid */}
      <div className="mb-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {styles.map((st) => {
          const active = st.id === selectedStyle;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => onSelectStyle(st)}
              className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                active
                  ? "border-emerald-400/70 bg-emerald-500/15 shadow-[0_0_20px_rgba(16,185,129,0.12)]"
                  : "border-slate-800 bg-slate-950/70 hover:border-slate-600"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-100">
                  {st.name}
                </span>
                <span className="font-mono text-[11px] text-slate-400">
                  {st.defaultBpm} BPM
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {st.tagline}
              </p>
            </button>
          );
        })}
      </div>

      {/* Transport + Live Waveform */}
      <div className="mb-5 space-y-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/80 p-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onTogglePlay}
            className={`flex shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition cursor-pointer ${
              isPlaying
                ? "bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/60 hover:bg-rose-500/30"
                : "bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/25 hover:bg-emerald-400"
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="h-4 w-4 fill-current" />
                Stop
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" />
                Generate
              </>
            )}
          </button>

          <canvas
            ref={canvasRef}
            width={340}
            height={54}
            className="h-12 min-w-0 flex-1 rounded-lg bg-slate-900/90"
          />
        </div>

        <div className="flex min-w-0 items-center gap-2.5 border-t border-slate-800/70 pt-2.5">
          <Volume2 className="h-4 w-4 shrink-0 text-slate-400" />
          <span className="shrink-0 text-xs text-slate-400">Volume</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.02}
            value={volume}
            onChange={(e) => onChangeVolume(Number(e.target.value))}
            aria-label="Master volume"
            className="min-w-0 flex-1 cursor-pointer"
          />
          <span className="w-9 shrink-0 text-right font-mono text-xs text-slate-300">
            {Math.round(volume * 100)}%
          </span>
        </div>
      </div>

      {/* Live Generative Sliders */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-slate-400">Tempo</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-semibold text-cyan-300">
                {bpm} BPM
              </span>
              {activeStyleInfo && bpm !== activeStyleInfo.defaultBpm && (
                <button
                  type="button"
                  onClick={() => onChangeBpm(activeStyleInfo.defaultBpm)}
                  title="Reset to style default BPM"
                  className="text-slate-500 hover:text-slate-300 cursor-pointer"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
          <input
            type="range"
            min={44}
            max={180}
            step={1}
            value={bpm}
            onChange={(e) => onChangeBpm(Number(e.target.value))}
            className="w-full cursor-pointer"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-slate-400">Density</span>
            <span className="font-mono font-semibold text-cyan-300">
              {Math.round(params.density * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={params.density}
            onChange={(e) =>
              onChangeParams({ ...params, density: Number(e.target.value) })
            }
            className="w-full cursor-pointer"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-slate-400">Harmonic Tension</span>
            <span className="font-mono font-semibold text-amber-300">
              {params.tension < 0.35
                ? "Pure"
                : params.tension < 0.7
                ? "Balanced"
                : "Exotic"}{" "}
              ({Math.round(params.tension * 100)}%)
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={params.tension}
            onChange={(e) =>
              onChangeParams({ ...params, tension: Number(e.target.value) })
            }
            className="w-full cursor-pointer"
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-slate-400">Deterministic Seed</span>
            <span className="font-mono text-slate-500">live bar sync</span>
          </div>
          <div className="flex gap-2">
            <input
              type="number"
              value={params.seed}
              onChange={(e) =>
                onChangeParams({
                  ...params,
                  seed: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-cyan-400"
            />
            <button
              type="button"
              onClick={() =>
                onChangeParams({
                  ...params,
                  seed: Math.floor(Math.random() * 9999) + 1,
                })
              }
              className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400 hover:text-white cursor-pointer"
            >
              <Dices className="h-3.5 w-3.5" />
              New
            </button>
          </div>
        </div>
      </div>

      {/* Offline WAV Export Bar */}
      <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-300">
              WAV Render Length
            </span>
            <div className="flex gap-1">
              {[4, 8, 16].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setExportBars(b)}
                  className={`rounded-md border px-2 py-0.5 font-mono text-xs transition cursor-pointer ${
                    exportBars === b
                      ? "border-cyan-400/70 bg-cyan-500/20 text-cyan-200"
                      : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {b} bars
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="flex items-center gap-2 rounded-xl border border-cyan-500/50 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50 cursor-pointer"
          >
            {exporting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Rendering WAV…
              </>
            ) : (
              <>
                <Download className="h-3.5 w-3.5" />
                Export WAV
              </>
            )}
          </button>
        </div>

        {exportNotice && (
          <p className="mt-2 font-mono text-[11px] text-emerald-300">
            {exportNotice}
          </p>
        )}
      </div>
    </section>
  );
}
