import { generateBar } from "@/engine/bridge";
import type { GenParams, JIScale, StyleId } from "@/engine/types";
import { createMasterGraph, scheduleEvent, TimbreId } from "./synth";

function encodeWav16BitStereo(buffer: AudioBuffer): ArrayBuffer {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataBytes = numFrames * blockAlign;

  const left = buffer.getChannelData(0);
  const right = numChannels > 1 ? buffer.getChannelData(1) : left;

  // Peak-normalize safely to -0.5 dBFS if peak exceeds ceiling or is very quiet
  let peak = 0;
  for (let i = 0; i < numFrames; i++) {
    const al = Math.abs(left[i]);
    const ar = Math.abs(right[i]);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
  }
  const normGain = peak > 0.001 ? Math.min(1.8, 0.94 / peak) : 1.0;

  const arrayBuffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true); // 16-bit
  writeStr(36, "data");
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    const l = Math.max(-1, Math.min(1, left[i] * normGain));
    const r = Math.max(-1, Math.min(1, right[i] * normGain));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    offset += 2;
    if (numChannels > 1) {
      view.setInt16(offset, r < 0 ? r * 0x8000 : r * 0x7fff, true);
      offset += 2;
    }
  }

  return arrayBuffer;
}

export interface WavRenderResult {
  blob: Blob;
  filename: string;
  durationSec: number;
}

export async function renderWavExport(
  scale: JIScale,
  style: StyleId,
  params: GenParams,
  bpm: number,
  bars: number,
  timbre: TimbreId = "sawtooth"
): Promise<WavRenderResult> {
  const sampleRate = 44100;
  const beatSec = 60 / Math.max(30, Math.min(240, bpm));
  const barDuration = beatSec * 4;
  const musicDuration = bars * barDuration;
  const tailSec = 2.2;
  const totalSec = musicDuration + tailSec;
  const totalFrames = Math.ceil(totalSec * sampleRate);

  const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);
  const graph = createMasterGraph(offlineCtx, {
    enableAnalyser: false,
    volume: 0.85,
  });

  for (let bar = 0; bar < bars; bar++) {
    const barStart = 0.04 + bar * barDuration;
    const events = generateBar(scale, style, params, bar);
    for (const ev of events) {
      scheduleEvent(offlineCtx, graph, ev, barStart + ev.time * beatSec, beatSec, {
        timbre,
        scale,
      });
    }
  }

  const renderedBuffer = await offlineCtx.startRendering();
  const wavBytes = encodeWav16BitStereo(renderedBuffer);
  const blob = new Blob([wavBytes], { type: "audio/wav" });

  const safeRatio = scale.seedRatioStr.replace(/[^0-9]+/g, "-");
  const filename = `microbe-${safeRatio}-${scale.mode}-${style}-${timbre}-s${params.seed}-${bars}bars.wav`;

  return { blob, filename, durationSec: totalSec };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
