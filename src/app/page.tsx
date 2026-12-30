"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MicrobeScheduler } from "@/audio/scheduler";
import {
  auditionChord,
  auditionNote,
  createMasterGraph,
  MasterAudioGraph,
  TimbreId,
} from "@/audio/synth";
import { renderWavExport, triggerBlobDownload } from "@/audio/wavExport";
import { GenerativeStudio } from "@/components/GenerativeStudio";
import { JIEnginePanel } from "@/components/JIEnginePanel";
import { MicrobeLogo } from "@/components/MicrobeLogo";
import { ScaleExplorer } from "@/components/ScaleExplorer";
import { ScaleExportPanel } from "@/components/ScaleExportPanel";
import {
  generateScale,
  listFamousScales,
  listRatioPresets,
  listStyles,
} from "@/engine/bridge";
import type {
  FamousScalePreset,
  GenParams,
  ScaleChord,
  ScaleConfig,
  StyleId,
  StyleInfo,
} from "@/engine/types";

const KEY_TO_DEGREE: Record<string, number> = {
  a: 0,
  s: 1,
  d: 2,
  f: 3,
  g: 4,
  h: 5,
  j: 6,
  k: 7,
  l: 8,
  ";": 9,
  q: 10,
  w: 11,
  e: 12,
  r: 13,
  t: 14,
  y: 15,
};

function matchesFamousScale(
  cfg: ScaleConfig,
  preset: FamousScalePreset
): boolean {
  if (
    cfg.seedRatio !== preset.seedRatio ||
    cfg.mode !== preset.mode ||
    cfg.scaleSize !== preset.scaleSize ||
    cfg.period !== preset.period
  ) {
    return false;
  }
  if (preset.mode === "generator" && preset.downSteps !== undefined) {
    const cfgDown =
      cfg.downSteps !== undefined
        ? cfg.downSteps
        : Math.floor((cfg.scaleSize - 1) / 4);
    if (cfgDown !== preset.downSteps) return false;
  }
  if (preset.mode === "lattice") {
    if ((cfg.anchorRatio ?? "3:2") !== (preset.anchorRatio ?? "3:2")) {
      return false;
    }
  }
  if (preset.mode === "harmonic") {
    if ((cfg.polarity ?? "otonal") !== (preset.polarity ?? "otonal")) {
      return false;
    }
  }
  return true;
}

export default function Home() {
  const presets = useMemo(() => listRatioPresets(), []);
  const famousScales = useMemo(() => listFamousScales(), []);
  const styles = useMemo(() => listStyles(), []);

  // Default: 3:2 Pythagorean Diatonic Scale (7 notes, 1 down-step, 2:1 octave)
  const [scaleConfig, setScaleConfig] = useState<ScaleConfig>({
    seedRatio: "3:2",
    mode: "generator",
    scaleSize: 7,
    downSteps: 1,
    baseHz: 220,
    period: "2:1",
    anchorRatio: "3:2",
    minStepCents: 35,
    includeReciprocal: true,
    polarity: "otonal",
  });

  const scale = useMemo(() => generateScale(scaleConfig), [scaleConfig]);

  const matchedFamous = useMemo(
    () => famousScales.find((fs) => matchesFamousScale(scaleConfig, fs)) ?? null,
    [famousScales, scaleConfig]
  );

  const activeScaleName = matchedFamous
    ? matchedFamous.name
    : `Custom ${scale.seedRatioStr} (${scale.size}-note)`;

  // Generative Studio state
  const [selectedStyle, setSelectedStyle] = useState<StyleId>("drone");
  const [timbre, setTimbre] = useState<TimbreId>("sawtooth");
  const [bpm, setBpm] = useState<number>(64);
  const [params, setParams] = useState<GenParams>({
    density: 0.65,
    tension: 0.35,
    seed: 42,
  });
  const [volume, setVolume] = useState<number>(0.82);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isSweeping, setIsSweeping] = useState<boolean>(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [barBeat, setBarBeat] = useState({ bar: 1, beat: 1 });
  const [activeDegrees, setActiveDegrees] = useState<Set<number>>(
    () => new Set()
  );
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  // Audio refs
  const audioCtxRef = useRef<AudioContext | null>(null);
  const graphRef = useRef<MasterAudioGraph | null>(null);
  const schedulerRef = useRef<MicrobeScheduler | null>(null);
  const degreeTimersRef = useRef<Map<number, number>>(new Map());
  const sweepTimersRef = useRef<number[]>([]);

  const handleSelectFamousScale = useCallback((preset: FamousScalePreset) => {
    setScaleConfig((prev) => ({
      ...prev,
      seedRatio: preset.seedRatio,
      mode: preset.mode,
      scaleSize: preset.scaleSize,
      period: preset.period,
      anchorRatio: preset.anchorRatio ?? prev.anchorRatio ?? "3:2",
      minStepCents: preset.minStepCents ?? prev.minStepCents ?? 35,
      includeReciprocal: preset.includeReciprocal ?? true,
      downSteps: preset.downSteps,
      polarity: preset.polarity ?? "otonal",
    }));
  }, []);

  const flashDegree = useCallback((degIdx: number, durationMs = 260) => {
    const existing = degreeTimersRef.current.get(degIdx);
    if (existing) window.clearTimeout(existing);

    setActiveDegrees((prev) => {
      const next = new Set(prev);
      next.add(degIdx);
      return next;
    });

    const timer = window.setTimeout(() => {
      degreeTimersRef.current.delete(degIdx);
      setActiveDegrees((prev) => {
        if (!prev.has(degIdx)) return prev;
        const next = new Set(prev);
        next.delete(degIdx);
        return next;
      });
    }, durationMs);

    degreeTimersRef.current.set(degIdx, timer);
  }, []);

  const ensureAudio = useCallback(async () => {
    try {
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        const ctx = new AudioCtor();
        const graph = createMasterGraph(ctx, { enableAnalyser: true, volume });
        audioCtxRef.current = ctx;
        graphRef.current = graph;
        schedulerRef.current = null;
        setAnalyser(graph.analyser);
      }
      if (audioCtxRef.current.state === "suspended") {
        await audioCtxRef.current.resume();
      }
      setAudioError(null);
      return { ctx: audioCtxRef.current, graph: graphRef.current! };
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Could not initialize Web Audio";
      setAudioError(msg);
      throw err;
    }
  }, [volume]);

  // Keep master gain in sync
  useEffect(() => {
    if (
      graphRef.current &&
      audioCtxRef.current &&
      audioCtxRef.current.state !== "closed"
    ) {
      graphRef.current.masterGain.gain.setTargetAtTime(
        volume,
        audioCtxRef.current.currentTime,
        0.02
      );
    }
  }, [volume]);

  // Keep live scheduler updated seamlessly without stopping playback
  useEffect(() => {
    schedulerRef.current?.updateConfig({
      scale,
      style: selectedStyle,
      bpm,
      params,
      timbre,
    });
  }, [scale, selectedStyle, bpm, params, timbre]);

  // Cleanup on unmount
  useEffect(() => {
    const degreeTimers = degreeTimersRef.current;
    return () => {
      schedulerRef.current?.stop();
      schedulerRef.current = null;
      sweepTimersRef.current.forEach((t) => window.clearTimeout(t));
      sweepTimersRef.current = [];
      degreeTimers.forEach((t) => window.clearTimeout(t));
      degreeTimers.clear();
      const ctx = audioCtxRef.current;
      audioCtxRef.current = null;
      graphRef.current = null;
      if (ctx && ctx.state !== "closed") {
        void ctx.close();
      }
    };
  }, []);

  const handlePlayDegree = useCallback(
    (degreeIndex: number, octaveOffset = 0) => {
      const deg = scale.degrees[degreeIndex];
      if (!deg) return;
      void ensureAudio().then(({ ctx, graph }) => {
        const hz = deg.hz * Math.pow(scale.periodFloat, octaveOffset);
        auditionNote(ctx, graph, hz, 0.9, 0.72, undefined, { timbre, scale });
        flashDegree(degreeIndex, 340);
      });
    },
    [scale, timbre, ensureAudio, flashDegree]
  );

  const handlePlayDyad = useCallback(
    (
      fromIndex: number,
      toIndex: number,
      octaveOffset = 0,
      wrapSecond = false
    ) => {
      const degA = scale.degrees[fromIndex];
      const degB = scale.degrees[toIndex];
      if (!degA || !degB) return;
      void ensureAudio().then(({ ctx, graph }) => {
        const octMult = Math.pow(scale.periodFloat, octaveOffset);
        const hzA = degA.hz * octMult;
        const hzB = degB.hz * octMult * (wrapSecond ? scale.periodFloat : 1);
        auditionChord(ctx, graph, [hzA, hzB], { timbre, scale });
        flashDegree(fromIndex, 700);
        flashDegree(toIndex, 700);
      });
    },
    [scale, timbre, ensureAudio, flashDegree]
  );

  const handlePlayChord = useCallback(
    (chord: ScaleChord) => {
      void ensureAudio().then(({ ctx, graph }) => {
        const hzList = chord.degrees
          .map((idx) => scale.degrees[idx]?.hz)
          .filter((h): h is number => typeof h === "number");
        if (hzList.length === 0) return;
        auditionChord(ctx, graph, hzList, { timbre, scale });
        chord.degrees.forEach((idx, i) => {
          window.setTimeout(() => flashDegree(idx, 900), i * 45);
        });
      });
    },
    [scale, timbre, ensureAudio, flashDegree]
  );

  const handlePlayScaleSweep = useCallback(
    (octaveOffset = 0) => {
      sweepTimersRef.current.forEach((t) => window.clearTimeout(t));
      sweepTimersRef.current = [];
      setIsSweeping(true);

      void ensureAudio()
        .then(({ ctx, graph }) => {
          const stepSec = 0.24;
          const baseTime = ctx.currentTime + 0.03;
          const octMult = Math.pow(scale.periodFloat, octaveOffset);

          scale.degrees.forEach((deg, idx) => {
            const noteTime = baseTime + idx * stepSec;
            auditionNote(ctx, graph, deg.hz * octMult, 0.6, 0.7, noteTime, {
              timbre,
              scale,
            });
            const id = window.setTimeout(() => {
              flashDegree(idx, 260);
            }, Math.round(idx * stepSec * 1000));
            sweepTimersRef.current.push(id);
          });

          const topIdx = scale.degrees.length;
          const topTime = baseTime + topIdx * stepSec;
          auditionNote(
            ctx,
            graph,
            scale.baseHz * scale.periodFloat * octMult,
            0.9,
            0.74,
            topTime,
            { timbre, scale }
          );
          const topId = window.setTimeout(() => {
            flashDegree(0, 420);
          }, Math.round(topIdx * stepSec * 1000));
          sweepTimersRef.current.push(topId);

          const doneId = window.setTimeout(() => {
            setIsSweeping(false);
          }, Math.round((topIdx + 1) * stepSec * 1000));
          sweepTimersRef.current.push(doneId);
        })
        .catch(() => {
          setIsSweeping(false);
        });
    },
    [scale, timbre, ensureAudio, flashDegree]
  );

  // Computer keyboard auditioning (A-L, Q-Y)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT")
      ) {
        return;
      }
      const deg = KEY_TO_DEGREE[e.key.toLowerCase()];
      if (deg !== undefined && deg < scale.degrees.length) {
        handlePlayDegree(deg, 0);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [scale.degrees.length, handlePlayDegree]);

  const handleSelectStyle = useCallback((style: StyleInfo) => {
    setSelectedStyle(style.id);
    setBpm(style.defaultBpm);
  }, []);

  const handleTogglePlay = useCallback(() => {
    if (isPlaying) {
      schedulerRef.current?.stop();
      setIsPlaying(false);
      return;
    }

    void ensureAudio().then(({ ctx, graph }) => {
      if (!schedulerRef.current) {
        schedulerRef.current = new MicrobeScheduler(
          ctx,
          graph,
          { scale, style: selectedStyle, bpm, params, timbre },
          {
            onBarBeat: (bar, beat) => setBarBeat({ bar, beat }),
            onActiveDegree: (deg, durMs) => flashDegree(deg, durMs),
          }
        );
      } else {
        schedulerRef.current.updateConfig({
          scale,
          style: selectedStyle,
          bpm,
          params,
          timbre,
        });
      }
      schedulerRef.current.start();
      setIsPlaying(true);
    });
  }, [isPlaying, ensureAudio, scale, selectedStyle, bpm, params, timbre, flashDegree]);

  const handleExportWav = useCallback(
    async (bars: number) => {
      const result = await renderWavExport(
        scale,
        selectedStyle,
        params,
        bpm,
        bars,
        timbre
      );
      triggerBlobDownload(result.blob, result.filename);
      return `Saved ${result.filename} (${result.durationSec.toFixed(1)}s, 44.1kHz 16-bit stereo)`;
    },
    [scale, selectedStyle, params, bpm, timbre]
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      {/* Studio Instrument Header — v1.1 Acoustic Microscopy Lab */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-[#272B23] pb-5">
        <div className="flex items-center gap-3.5">
          <MicrobeLogo
            ratioStr={scale.seedRatioStr}
            size={50}
            isPlaying={isPlaying}
          />
          <div>
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h1 className="font-serif text-2xl font-medium tracking-tight text-[#F2ECE0] sm:text-3xl">
                Microbe Music
              </h1>
              <span className="rounded border border-[#2C3127] bg-[#141612] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#38D39F]">
                v1.1 · JI + CLJS
              </span>
            </div>
            <p className="mt-0.5 text-xs tracking-wide text-[#A29B8D]">
              Acoustic Microscopy Lab — Just Intonation scale craft, ClojureScript
              generative synthesis &amp; DAW tuning export.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums">
          <span className="rounded-lg border border-[#E5A93C]/40 bg-[#141612] px-3 py-1.5 text-[#E5A93C]">
            <span className="font-serif text-sm font-normal text-[#F2ECE0] mr-1.5">
              {activeScaleName}
            </span>
            {scale.seedRatioStr}
          </span>
          <span className="rounded-lg border border-[#272B23] bg-[#141612] px-3 py-1.5 text-[#A29B8D]">
            {scale.mode} · {scale.size} deg · {scale.baseHz} Hz
          </span>
        </div>
      </header>

      {audioError && (
        <div className="mb-4 rounded-xl border border-[#E05263]/45 bg-[#E05263]/12 px-4 py-2.5 text-xs text-[#F49AA5]">
          Audio engine error: {audioError}
        </div>
      )}

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[440px_1fr]">
        <div className="space-y-6">
          <JIEnginePanel
            config={scaleConfig}
            scale={scale}
            presets={presets}
            famousScales={famousScales}
            activeFamousId={matchedFamous?.id ?? null}
            activeScaleName={activeScaleName}
            onChange={setScaleConfig}
            onSelectFamousScale={handleSelectFamousScale}
          />

          <GenerativeStudio
            styles={styles}
            selectedStyle={selectedStyle}
            bpm={bpm}
            params={params}
            volume={volume}
            isPlaying={isPlaying}
            barBeat={barBeat}
            analyser={analyser}
            onSelectStyle={handleSelectStyle}
            onChangeBpm={setBpm}
            onChangeParams={setParams}
            onChangeVolume={setVolume}
            onTogglePlay={handleTogglePlay}
            onExportWav={handleExportWav}
          />
        </div>

        <div className="space-y-6">
          <ScaleExplorer
            scale={scale}
            scaleName={activeScaleName}
            timbre={timbre}
            activeDegrees={activeDegrees}
            isSweeping={isSweeping}
            onChangeTimbre={setTimbre}
            onPlayDegree={handlePlayDegree}
            onPlayDyad={handlePlayDyad}
            onPlayChord={handlePlayChord}
            onPlayScaleSweep={handlePlayScaleSweep}
          />

          <ScaleExportPanel scale={scale} scaleName={activeScaleName} />
        </div>
      </div>
    </main>
  );
}
