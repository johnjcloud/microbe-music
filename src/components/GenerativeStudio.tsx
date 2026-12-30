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

  const activeStyleInfo =
    styles.find((s) => s.id === selectedStyle) ?? styles[0];

  // Phosphor-inspired oscilloscope waveform visualizer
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

      // Subtle microscope reticle gridlines
      ctx2d.strokeStyle = "rgba(58, 64, 52, 0.45)";
      ctx2d.lineWidth = 1;
      ctx2d.beginPath();
      ctx2d.moveTo(0, h / 2);
      ctx2d.lineTo(w, h / 2);
      for (let gx = w / 4; gx < w; gx += w / 4) {
        ctx2d.moveTo(gx, 0);
        ctx2d.lineTo(gx, h);
      }
      ctx2d.stroke();

      if (analyser && data) {
        analyser.getByteTimeDomainData(data);
        ctx2d.strokeStyle = isPlaying ? "#38D39F" : "#6E695E";
        ctx2d.lineWidth = 1.8;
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
    <section className="rounded-2xl border border-[#272B23] bg-[#141612] p-5">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-[#23271F] pb-3">
        <div className="flex items-center gap-2">
          <AudioWaveform className="h-3.5 w-3.5 text-[#38D39F]" />
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A29B8D]">
            03 · Generative Engine
          </h2>
        </div>
        <span
          className={`rounded-md border px-2 py-0.5 font-mono text-[10px] tabular-nums ${
            isPlaying
              ? "border-[#38D39F]/50 bg-[#38D39F]/12 text-[#38D39F]"
              : "border-[#272B23] bg-[#0F110D] text-[#6E695E]"
          }`}
        >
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
                  ? "border-[#38D39F]/70 bg-[#38D39F]/10"
                  : "border-[#242820] bg-[#0F110D] hover:border-[#3A4034]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[#F2ECE0]">
                  {st.name}
                </span>
                <span className="font-mono text-[10px] tabular-nums text-[#6E695E]">
                  {st.defaultBpm} BPM
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#A29B8D]">
                {st.tagline}
              </p>
            </button>
          );
        })}
      </div>

      {/* Transport + Live Oscilloscope + Volume */}
      <div className="mb-5 space-y-3 overflow-hidden rounded-xl border border-[#242820] bg-[#0F110D] p-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onTogglePlay}
            className={`flex shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-3 text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
              isPlaying
                ? "border border-[#E05263]/70 bg-[#E05263]/18 text-[#F49AA5] hover:bg-[#E05263]/28"
                : "bg-[#38D39F] text-[#0C0D0B] hover:bg-[#4EE0AE]"
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                Stop
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Generate
              </>
            )}
          </button>

          <canvas
            ref={canvasRef}
            width={340}
            height={54}
            className="h-12 min-w-0 flex-1 rounded-md border border-[#1E221A] bg-[#0B0C0A]"
          />
        </div>

        <div className="flex min-w-0 items-center gap-2.5 border-t border-[#1E221A] pt-2.5">
          <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#6E695E]" />
          <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E695E]">
            Gain
          </span>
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
          <span className="w-9 shrink-0 text-right font-mono text-xs tabular-nums text-[#A29B8D]">
            {Math.round(volume * 100)}%
          </span>
        </div>
      </div>

      {/* Live Generative Sliders */}
      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="text-[#A29B8D]">Tempo</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono font-semibold tabular-nums text-[#F2ECE0]">
                {bpm} BPM
              </span>
              {activeStyleInfo && bpm !== activeStyleInfo.defaultBpm && (
                <button
                  type="button"
                  onClick={() => onChangeBpm(activeStyleInfo.defaultBpm)}
                  title="Reset to style default BPM"
                  className="text-[#6E695E] hover:text-[#F2ECE0] cursor-pointer"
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
            <span className="text-[#A29B8D]">Density</span>
            <span className="font-mono font-semibold tabular-nums text-[#F2ECE0]">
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
            <span className="text-[#A29B8D]">Harmonic Tension</span>
            <span className="font-mono font-semibold tabular-nums text-[#E5A93C]">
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
            <span className="text-[#A29B8D]">Seed</span>
            <span className="font-mono text-[10px] text-[#6E695E]">
              bar-synced
            </span>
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
              className="w-full rounded-lg border border-[#2C3127] bg-[#0F110D] px-3 py-1.5 font-mono text-xs tabular-nums text-[#F2ECE0] outline-none focus:border-[#E5A93C]"
            />
            <button
              type="button"
              onClick={() =>
                onChangeParams({
                  ...params,
                  seed: Math.floor(Math.random() * 9999) + 1,
                })
              }
              className="flex shrink-0 items-center gap-1.5 rounded-lg border border-[#2C3127] bg-[#1B1E18] px-3 py-1.5 text-xs font-medium text-[#F2ECE0] transition hover:border-[#E5A93C] cursor-pointer"
            >
              <Dices className="h-3.5 w-3.5 text-[#E5A93C]" />
              New
            </button>
          </div>
        </div>
      </div>

      {/* Offline WAV Export Bar */}
      <div className="rounded-xl border border-[#242820] bg-[#0F110D] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E695E]">
              WAV Render
            </span>
            <div className="flex gap-1">
              {[4, 8, 16].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setExportBars(b)}
                  className={`rounded border px-2 py-0.5 font-mono text-xs tabular-nums transition cursor-pointer ${
                    exportBars === b
                      ? "border-[#E5A93C]/70 bg-[#E5A93C]/15 text-[#E5A93C]"
                      : "border-[#242820] bg-[#141612] text-[#6E695E] hover:text-[#F2ECE0]"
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
            className="flex items-center gap-2 rounded-lg border border-[#38D39F]/50 bg-[#38D39F]/15 px-3.5 py-2 text-xs font-semibold text-[#38D39F] transition hover:bg-[#38D39F]/25 disabled:opacity-50 cursor-pointer"
          >
            {exporting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Rendering…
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
          <p className="mt-2 font-mono text-[11px] text-[#38D39F]">
            {exportNotice}
          </p>
        )}
      </div>
    </section>
  );
}
