import { generateBar } from "@/engine/bridge";
import type { GenParams, JIScale, MusicEvent, StyleId } from "@/engine/types";
import { MasterAudioGraph, scheduleEvent, TimbreId } from "./synth";

export interface SchedulerConfig {
  scale: JIScale;
  style: StyleId;
  bpm: number;
  params: GenParams;
  timbre: TimbreId;
}

export interface SchedulerCallbacks {
  onBarBeat?: (bar: number, beat: number) => void;
  onActiveDegree?: (degreeIndex: number, durationMs: number) => void;
}

export class MicrobeScheduler {
  private ctx: AudioContext;
  private graph: MasterAudioGraph;
  private config: SchedulerConfig;
  private callbacks: SchedulerCallbacks;

  private running = false;
  private timerId: number | null = null;
  private pendingTimeouts = new Set<number>();

  private currentBar = 0;
  private barStartTime = 0;
  private currentBarEvents: MusicEvent[] = [];
  private nextEventIdx = 0;
  private lastVisualBeat = -1;

  private readonly lookaheadSec = 0.14;
  private readonly tickMs = 25;

  constructor(
    ctx: AudioContext,
    graph: MasterAudioGraph,
    config: SchedulerConfig,
    callbacks: SchedulerCallbacks = {}
  ) {
    this.ctx = ctx;
    this.graph = graph;
    this.config = config;
    this.callbacks = callbacks;
  }

  public updateConfig(next: SchedulerConfig): void {
    this.config = next;
  }

  public isRunning(): boolean {
    return this.running;
  }

  public start(): void {
    if (this.running) return;
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    this.running = true;
    this.currentBar = 0;
    this.barStartTime = this.ctx.currentTime + 0.06;
    this.loadBar(0);
    this.lastVisualBeat = -1;
    this.timerId = window.setInterval(() => this.tick(), this.tickMs);
  }

  public stop(): void {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.pendingTimeouts.forEach((id) => window.clearTimeout(id));
    this.pendingTimeouts.clear();
  }

  private loadBar(barIdx: number): void {
    this.currentBar = barIdx;
    this.currentBarEvents = generateBar(
      this.config.scale,
      this.config.style,
      this.config.params,
      barIdx
    );
    this.nextEventIdx = 0;
  }

  private scheduleVisual(delayMs: number, fn: () => void): void {
    const id = window.setTimeout(() => {
      this.pendingTimeouts.delete(id);
      if (this.running) fn();
    }, Math.max(0, delayMs));
    this.pendingTimeouts.add(id);
  }

  private tick(): void {
    if (!this.running) return;

    const now = this.ctx.currentTime;
    const beatSec = 60 / Math.max(30, Math.min(240, this.config.bpm));
    const barDuration = beatSec * 4;
    const horizon = now + this.lookaheadSec;

    // Update bar/beat indicator
    const elapsedInBar = now - this.barStartTime;
    if (elapsedInBar >= 0) {
      const beatIdx = Math.min(3, Math.floor(elapsedInBar / beatSec));
      const token = this.currentBar * 4 + beatIdx;
      if (token !== this.lastVisualBeat) {
        this.lastVisualBeat = token;
        this.callbacks.onBarBeat?.(this.currentBar + 1, beatIdx + 1);
      }
    }

    // Schedule all events up to lookahead horizon, rolling across bars seamlessly
    let safety = 0;
    while (safety < 64) {
      safety++;
      if (this.nextEventIdx < this.currentBarEvents.length) {
        const ev = this.currentBarEvents[this.nextEventIdx];
        const evTime = this.barStartTime + ev.time * beatSec;
        if (evTime <= horizon) {
          scheduleEvent(this.ctx, this.graph, ev, evTime, beatSec, {
            timbre: this.config.timbre,
            scale: this.config.scale,
          });
          if (ev.degreeIndex !== null && ev.degreeIndex !== undefined) {
            const deg = ev.degreeIndex;
            const delayMs = (evTime - now) * 1000;
            const durMs = Math.max(120, Math.min(900, ev.duration * beatSec * 1000));
            this.scheduleVisual(delayMs, () => {
              this.callbacks.onActiveDegree?.(deg, durMs);
            });
          }
          this.nextEventIdx++;
          continue;
        }
        break;
      }

      // Finished all events in current bar: check if next bar falls inside horizon
      const nextBarStart = this.barStartTime + barDuration;
      if (nextBarStart <= horizon) {
        this.barStartTime = nextBarStart;
        this.loadBar(this.currentBar + 1);
        continue;
      }
      break;
    }
  }
}
