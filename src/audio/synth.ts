import type { JIScale, MusicEvent } from "@/engine/types";

export type TimbreId =
  | "sine"
  | "triangle"
  | "sawtooth"
  | "square"
  | "plucked"
  | "epiano"
  | "sethares";

export interface TimbreInfo {
  id: TimbreId;
  name: string;
  shortName: string;
  description: string;
}

export const TIMBRE_KITS: TimbreInfo[] = [
  {
    id: "sine",
    name: "Sine Wave",
    shortName: "Sine",
    description: "Pure fundamental sine wave — zero upper harmonics for surgical pitch checks",
  },
  {
    id: "triangle",
    name: "Triangle Wave",
    shortName: "Triangle",
    description: "Warm, mellow odd harmonics — soft flute & mallet character",
  },
  {
    id: "sawtooth",
    name: "Sawtooth Wave",
    shortName: "Sawtooth",
    description: "Rich full harmonic series — clearly reveals pure JI chord lock-in and wolf beating",
  },
  {
    id: "square",
    name: "Square Wave",
    shortName: "Square",
    description: "Hollow, woody odd harmonics — reed & vintage synth texture",
  },
  {
    id: "plucked",
    name: "Plucked String",
    shortName: "Plucked",
    description: "Karplus–Strong plucked string & bowed strings for pads/drones",
  },
  {
    id: "epiano",
    name: "Electric Piano",
    shortName: "E-Piano",
    description: "Warm Rhodes tine electric piano with gentle bell transient",
  },
  {
    id: "sethares",
    name: "Sethares Spectral",
    shortName: "Sethares",
    description: "Additive partials dynamically retuned to your active JI scale & period",
  },
];

export interface SynthContextOptions {
  timbre: TimbreId;
  scale?: JIScale;
}

export interface MasterAudioGraph {
  dryBus: GainNode;
  reverbSend: GainNode;
  delaySend: GainNode;
  masterGain: GainNode;
  analyser: AnalyserNode | null;
  noiseBuffer: AudioBuffer;
}

/** Deterministic PRNG for noise, Karplus-Strong excitation & reverb IRs (identical live & offline). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createNoiseBuffer(ctx: BaseAudioContext, seconds = 1.5): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const rand = mulberry32(1337);
  for (let i = 0; i < length; i++) {
    data[i] = rand() * 2 - 1;
  }
  return buffer;
}

function createReverbImpulse(
  ctx: BaseAudioContext,
  durationSec = 2.4,
  decay = 2.8
): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  const rand = mulberry32(9001);
  for (let ch = 0; ch < 2; ch++) {
    const channel = impulse.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const env = Math.pow(1 - t, decay);
      const white = rand() * 2 - 1;
      lp = lp * 0.58 + white * 0.42;
      channel[i] = lp * env;
    }
  }
  return impulse;
}

export function createMasterGraph(
  ctx: BaseAudioContext,
  options: { enableAnalyser?: boolean; volume?: number } = {}
): MasterAudioGraph {
  const { enableAnalyser = true, volume = 0.82 } = options;

  const dryBus = ctx.createGain();
  dryBus.gain.value = 0.92;

  const masterGain = ctx.createGain();
  masterGain.gain.value = volume;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -10;
  compressor.knee.value = 14;
  compressor.ratio.value = 4;
  compressor.attack.value = 0.004;
  compressor.release.value = 0.14;

  // Stereo algorithmic reverb bus
  const reverbSend = ctx.createGain();
  reverbSend.gain.value = 0.34;
  const convolver = ctx.createConvolver();
  convolver.buffer = createReverbImpulse(ctx, 2.3, 2.6);
  const reverbFilter = ctx.createBiquadFilter();
  reverbFilter.type = "lowpass";
  reverbFilter.frequency.value = 4200;
  reverbSend.connect(convolver);
  convolver.connect(reverbFilter);
  reverbFilter.connect(masterGain);

  // Warm feedback delay bus
  const delaySend = ctx.createGain();
  delaySend.gain.value = 0.22;
  const delayNode = ctx.createDelay(1.5);
  delayNode.delayTime.value = 0.31;
  const delayFb = ctx.createGain();
  delayFb.gain.value = 0.34;
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = "lowpass";
  delayFilter.frequency.value = 2600;
  delaySend.connect(delayNode);
  delayNode.connect(delayFilter);
  delayFilter.connect(delayFb);
  delayFb.connect(delayNode);
  delayFilter.connect(masterGain);

  dryBus.connect(masterGain);
  masterGain.connect(compressor);

  let analyser: AnalyserNode | null = null;
  if (enableAnalyser && typeof ctx.createAnalyser === "function") {
    analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.82;
    compressor.connect(analyser);
    analyser.connect(ctx.destination);
  } else {
    compressor.connect(ctx.destination);
  }

  return {
    dryBus,
    reverbSend,
    delaySend,
    masterGain,
    analyser,
    noiseBuffer: createNoiseBuffer(ctx, 1.5),
  };
}

function connectVoiceOutput(
  ctx: BaseAudioContext,
  graph: MasterAudioGraph,
  node: AudioNode,
  pan: number,
  reverbAmount: number,
  delayAmount: number
) {
  let out: AudioNode = node;
  if (typeof ctx.createStereoPanner === "function") {
    const panner = ctx.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    node.connect(panner);
    out = panner;
  }
  out.connect(graph.dryBus);
  if (reverbAmount > 0.001) {
    const rv = ctx.createGain();
    rv.gain.value = reverbAmount;
    out.connect(rv);
    rv.connect(graph.reverbSend);
  }
  if (delayAmount > 0.001) {
    const dl = ctx.createGain();
    dl.gain.value = delayAmount;
    out.connect(dl);
    dl.connect(graph.delaySend);
  }
}

function clampHz(hz: number): number {
  return Math.max(24, Math.min(14000, Number.isFinite(hz) ? hz : 220));
}

/**
 * Computes Sethares-style scale-matched overtone partial multipliers from the active JI scale.
 * For 2:1 octave scales, aligns partials with the seed & cleanest scale ratios;
 * for 3:1 Bohlen-Pierce tritave scales, eliminates conflicting even octaves and uses tritave-aligned partials.
 */
export function getSetharesPartials(
  scale?: JIScale
): Array<{ ratio: number; amp: number; label: string }> {
  const period = scale?.periodFloat ?? 2.0;
  const periodLabel = scale?.periodStr ?? "2:1";

  const partials: Array<{ ratio: number; amp: number; label: string }> = [
    { ratio: 1.0, amp: 1.0, label: "1:1" },
  ];

  if (scale && scale.degrees.length > 1) {
    const nonUnison = scale.degrees.slice(1);
    const seedDeg = nonUnison.find((d) => d.role === "seed");
    const cleanest = [...nonUnison]
      .sort((a, b) => a.tenneyHeight - b.tenneyHeight)
      .slice(0, 3);
    const chosen = [
      ...(seedDeg ? [seedDeg] : []),
      ...cleanest.filter((d) => d.index !== seedDeg?.index),
    ].slice(0, 3);

    // Add fundamental period partial (e.g. 2.0 for octave, 3.0 for tritave)
    partials.push({ ratio: period, amp: 0.44, label: periodLabel });

    // Place upper partials at chosen scale degrees * period so overtones lock directly into scale intervals
    const amps = [0.3, 0.21, 0.14];
    chosen.forEach((deg, idx) => {
      const mult = deg.decimal * period;
      if (mult > 1.05 && mult < 10.5) {
        partials.push({
          ratio: mult,
          amp: amps[idx] ?? 0.12,
          label: `${deg.ratioStr}×${periodLabel.split(":")[0]}`,
        });
      }
    });

    // Shimmering second period partial
    if (period * period <= 10.5) {
      partials.push({
        ratio: period * period,
        amp: 0.1,
        label: `${periodLabel}²`,
      });
    }
  } else {
    partials.push(
      { ratio: 2.0, amp: 0.42, label: "2:1" },
      { ratio: 3.0, amp: 0.28, label: "3:1" },
      { ratio: 4.0, amp: 0.18, label: "4:1" },
      { ratio: 5.0, amp: 0.12, label: "5:1" }
    );
  }

  // Deduplicate nearby ratios and sort ascending
  const deduped: Array<{ ratio: number; amp: number; label: string }> = [];
  for (const p of partials.sort((a, b) => a.ratio - b.ratio)) {
    if (!deduped.some((q) => Math.abs(q.ratio - p.ratio) < 0.04)) {
      deduped.push(p);
    }
  }
  return deduped.slice(0, 6);
}

/**
 * Physical-modeling Karplus-Strong plucked string synthesized into an exact-pitch AudioBuffer
 * using fractional-delay linear interpolation (zero DelayNode block-size pitch ceiling).
 */
function createKarplusStrongBuffer(
  ctx: BaseAudioContext,
  hz: number,
  durationSec: number,
  brightness: number
): AudioBuffer {
  const sr = ctx.sampleRate;
  const totalSec = Math.max(0.18, Math.min(2.4, durationSec + 0.32));
  const totalSamples = Math.floor(sr * totalSec);
  const buffer = ctx.createBuffer(1, totalSamples, sr);
  const out = buffer.getChannelData(0);

  const exactPeriod = Math.max(2.1, sr / Math.max(35, Math.min(4800, hz)));
  const bufLen = Math.ceil(exactPeriod) + 4;
  const ring = new Float32Array(bufLen);
  const rand = mulberry32(Math.round(hz * 100) ^ 0x51a7);

  // Softly low-pass filtered burst excitation (warm acoustic pluck)
  let lp = 0;
  const initLen = Math.floor(exactPeriod);
  const pluckSmooth = 0.35 + (1 - brightness) * 0.45;
  for (let i = 0; i < initLen; i++) {
    const white = rand() * 2 - 1;
    lp = lp * pluckSmooth + white * (1 - pluckSmooth);
    ring[i] = lp;
  }
  // Remove DC offset from initial burst
  let mean = 0;
  for (let i = 0; i < initLen; i++) mean += ring[i];
  mean /= Math.max(1, initLen);
  for (let i = 0; i < initLen; i++) ring[i] -= mean;

  // Pitch-compensated damping factor so high and low notes sustain naturally
  const damp = Math.min(0.9972, Math.max(0.982, 0.996 - 1.2 / (hz + 60)));
  const brightMix = 0.45 + brightness * 0.22;

  let writeIdx = initLen % bufLen;
  let prevSample = 0;
  for (let i = 0; i < totalSamples; i++) {
    const readPos = (writeIdx - exactPeriod + bufLen * 4) % bufLen;
    const i0 = Math.floor(readPos);
    const i1 = (i0 + 1) % bufLen;
    const frac = readPos - i0;
    const delayed = ring[i0] * (1 - frac) + ring[i1] * frac;
    const filtered = (delayed * brightMix + prevSample * (1 - brightMix)) * damp;
    prevSample = delayed;

    ring[writeIdx] = filtered;
    out[i] = filtered;
    writeIdx = (writeIdx + 1) % bufLen;
  }

  return buffer;
}

function scheduleKarplusPluck(
  ctx: BaseAudioContext,
  graph: MasterAudioGraph,
  hz: number,
  t: number,
  dur: number,
  vel: number,
  cutoff: number,
  pan: number,
  reverb = 0.32,
  delay = 0.2
) {
  const src = ctx.createBufferSource();
  src.buffer = createKarplusStrongBuffer(ctx, hz, dur, cutoff);

  const body = ctx.createBiquadFilter();
  body.type = "peaking";
  body.frequency.value = Math.min(1800, Math.max(180, hz * 1.5));
  body.Q.value = 1.2;
  body.gain.value = 3.0;

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(vel * 0.56, t + 0.003);
  amp.gain.setValueAtTime(vel * 0.48, t + Math.max(0.04, dur * 0.78));
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.28);

  src.connect(body);
  body.connect(amp);
  connectVoiceOutput(ctx, graph, amp, pan, reverb, delay);

  src.start(t);
  src.stop(t + dur + 0.3);
}

function scheduleBowedString(
  ctx: BaseAudioContext,
  graph: MasterAudioGraph,
  hz: number,
  t: number,
  dur: number,
  vel: number,
  cutoff: number,
  pan: number,
  isDrone: boolean
) {
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const fund = ctx.createOscillator();
  osc1.type = "sawtooth";
  osc2.type = "sawtooth";
  fund.type = "sine";

  osc1.frequency.setValueAtTime(hz, t);
  osc2.frequency.setValueAtTime(hz * 1.0018, t);
  fund.frequency.setValueAtTime(hz, t);

  const sawGain = ctx.createGain();
  sawGain.gain.value = 0.22;
  const fundGain = ctx.createGain();
  fundGain.gain.value = 0.45;

  // Warm wooden string body formant + silky lowpass
  const body = ctx.createBiquadFilter();
  body.type = "peaking";
  body.frequency.value = isDrone ? 240 : 440;
  body.Q.value = 1.6;
  body.gain.value = 4.2;

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  const peakCut = Math.min(3600, Math.max(260, hz * (1.8 + cutoff * 4.2)));
  lp.frequency.setValueAtTime(peakCut * 0.55, t);
  lp.frequency.linearRampToValueAtTime(peakCut, t + Math.min(0.8, dur * 0.4));
  lp.frequency.linearRampToValueAtTime(peakCut * 0.65, t + dur);
  lp.Q.value = 1.1;

  const amp = ctx.createGain();
  const atk = Math.min(isDrone ? 0.8 : 0.45, dur * 0.3);
  const rel = Math.min(1.0, dur * 0.35);
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(vel * (isDrone ? 0.32 : 0.24), t + atk);
  amp.gain.setValueAtTime(vel * (isDrone ? 0.28 : 0.2), t + Math.max(atk, dur - rel));
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);

  osc1.connect(sawGain);
  osc2.connect(sawGain);
  sawGain.connect(body);
  fund.connect(fundGain);
  fundGain.connect(body);
  body.connect(lp);
  lp.connect(amp);
  connectVoiceOutput(ctx, graph, amp, pan, isDrone ? 0.55 : 0.72, 0.14);

  osc1.start(t);
  osc2.start(t);
  fund.start(t);
  osc1.stop(t + dur + 0.3);
  osc2.stop(t + dur + 0.3);
  fund.stop(t + dur + 0.3);
}

function scheduleRhodes(
  ctx: BaseAudioContext,
  graph: MasterAudioGraph,
  hz: number,
  t: number,
  dur: number,
  vel: number,
  cutoff: number,
  pan: number,
  longSustain = false
) {
  // Fundamental + warm 2nd harmonic + FM metallic tine transient
  const carrier = ctx.createOscillator();
  const tineMod = ctx.createOscillator();
  const tineGain = ctx.createGain();
  const warm2 = ctx.createOscillator();
  const warm2Gain = ctx.createGain();

  carrier.type = "sine";
  tineMod.type = "sine";
  warm2.type = "sine";

  carrier.frequency.setValueAtTime(hz, t);
  tineMod.frequency.setValueAtTime(hz * 7, t);
  warm2.frequency.setValueAtTime(hz * 2, t);

  tineGain.gain.setValueAtTime(hz * (0.6 + vel * 1.4 + cutoff * 0.8), t);
  tineGain.gain.exponentialRampToValueAtTime(0.01, t + 0.16);

  warm2Gain.gain.setValueAtTime(0.18, t);
  warm2Gain.gain.exponentialRampToValueAtTime(0.02, t + Math.min(0.6, dur));

  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = Math.min(5200, hz * (3.5 + cutoff * 5));

  const amp = ctx.createGain();
  const atk = longSustain ? Math.min(0.32, dur * 0.2) : 0.008;
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(vel * (longSustain ? 0.24 : 0.32), t + atk);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur + (longSustain ? 0.3 : 0.14));

  tineMod.connect(tineGain);
  tineGain.connect(carrier.frequency);
  carrier.connect(lp);
  warm2.connect(warm2Gain);
  warm2Gain.connect(lp);
  lp.connect(amp);
  connectVoiceOutput(ctx, graph, amp, pan, longSustain ? 0.65 : 0.34, 0.26);

  carrier.start(t);
  tineMod.start(t);
  warm2.start(t);
  carrier.stop(t + dur + 0.35);
  tineMod.stop(t + dur + 0.35);
  warm2.stop(t + dur + 0.35);
}

function scheduleAnalog(
  ctx: BaseAudioContext,
  graph: MasterAudioGraph,
  hz: number,
  t: number,
  dur: number,
  vel: number,
  cutoff: number,
  pan: number,
  accent: boolean,
  isPad: boolean
) {
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  osc1.type = "sawtooth";
  osc2.type = isPad ? "sawtooth" : "square";
  osc1.frequency.setValueAtTime(hz, t);
  osc2.frequency.setValueAtTime(isPad ? hz * 1.0035 : hz * 0.5, t);

  const g2 = ctx.createGain();
  g2.gain.value = isPad ? 0.65 : 0.32;

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.Q.value = accent ? 7.5 : isPad ? 2.4 : 4.0;
  const startCut = Math.min(8800, Math.max(200, hz * (2.2 + cutoff * (accent ? 7.5 : 4.8))));
  const endCut = Math.max(150, hz * 1.35);
  if (isPad) {
    filter.frequency.setValueAtTime(endCut, t);
    filter.frequency.linearRampToValueAtTime(startCut * 0.75, t + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(endCut, t + dur);
  } else {
    filter.frequency.setValueAtTime(startCut, t);
    filter.frequency.exponentialRampToValueAtTime(endCut, t + Math.min(0.28, dur));
  }

  const amp = ctx.createGain();
  const atk = isPad ? Math.min(0.55, dur * 0.28) : 0.006;
  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(vel * (isPad ? 0.16 : 0.22), t + atk);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur + (isPad ? 0.25 : 0.06));

  osc1.connect(filter);
  osc2.connect(g2);
  g2.connect(filter);
  filter.connect(amp);
  connectVoiceOutput(ctx, graph, amp, pan, isPad ? 0.62 : 0.22, isPad ? 0.24 : 0.3);

  osc1.start(t);
  osc2.start(t);
  osc1.stop(t + dur + 0.3);
  osc2.stop(t + dur + 0.3);
}

function scheduleSetharesSpectral(
  ctx: BaseAudioContext,
  graph: MasterAudioGraph,
  hz: number,
  t: number,
  dur: number,
  vel: number,
  pan: number,
  scale: JIScale | undefined,
  longSustain: boolean
) {
  const partials = getSetharesPartials(scale);
  const sum = ctx.createGain();
  sum.gain.value = 0.42;

  const atk = longSustain ? Math.min(0.65, dur * 0.28) : 0.009;
  const totalAmp = partials.reduce((acc, p) => acc + p.amp, 0) || 1;

  partials.forEach((p, idx) => {
    const pHz = hz * p.ratio;
    if (pHz > 13500) return;

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(pHz, t);

    const pGain = ctx.createGain();
    const normAmp = (p.amp / totalAmp) * vel * (longSustain ? 0.62 : 0.78);
    // Higher partials decay faster for organic spectral bloom
    const pDur = longSustain
      ? dur + 0.25
      : Math.max(0.1, dur / (1 + idx * 0.32));

    pGain.gain.setValueAtTime(0.0001, t);
    pGain.gain.linearRampToValueAtTime(Math.max(0.0002, normAmp), t + atk * (1 + idx * 0.12));
    pGain.gain.exponentialRampToValueAtTime(0.0001, t + pDur + 0.05);

    osc.connect(pGain);
    pGain.connect(sum);

    osc.start(t);
    osc.stop(t + pDur + 0.08);
  });

  connectVoiceOutput(ctx, graph, sum, pan, longSustain ? 0.72 : 0.48, 0.32);
}

function scheduleWaveVoice(
  ctx: BaseAudioContext,
  graph: MasterAudioGraph,
  waveType: OscillatorType,
  hz: number,
  t: number,
  dur: number,
  vel: number,
  cutoff: number,
  pan: number,
  accent: boolean,
  isLong: boolean
) {
  const osc = ctx.createOscillator();
  osc.type = waveType;
  osc.frequency.setValueAtTime(hz, t);

  const isBright = waveType === "sawtooth" || waveType === "square";
  let lastNode: AudioNode = osc;

  if (isBright) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.Q.value = accent ? 5.5 : isLong ? 1.8 : 2.6;
    const peakCut = Math.min(7200, Math.max(240, hz * (2.4 + cutoff * (accent ? 6.5 : 4.2))));
    const settleCut = Math.max(180, hz * (isLong ? 2.2 : 1.6));
    if (isLong) {
      filter.frequency.setValueAtTime(settleCut, t);
      filter.frequency.linearRampToValueAtTime(peakCut * 0.78, t + dur * 0.45);
      filter.frequency.linearRampToValueAtTime(settleCut, t + dur);
    } else {
      filter.frequency.setValueAtTime(peakCut, t);
      filter.frequency.exponentialRampToValueAtTime(settleCut, t + Math.min(0.32, dur));
    }
    osc.connect(filter);
    lastNode = filter;
  }

  const amp = ctx.createGain();
  const levelScale =
    waveType === "sine"
      ? 0.34
      : waveType === "triangle"
      ? 0.32
      : waveType === "square"
      ? 0.19
      : 0.21;
  const atk = isLong ? Math.min(0.6, dur * 0.28) : 0.008;
  const rel = isLong ? Math.min(0.9, dur * 0.32) : Math.min(0.18, dur * 0.45);

  amp.gain.setValueAtTime(0.0001, t);
  amp.gain.linearRampToValueAtTime(vel * levelScale, t + atk);
  amp.gain.setValueAtTime(
    vel * levelScale * 0.88,
    t + Math.max(atk, dur - rel)
  );
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur + (isLong ? 0.22 : 0.06));

  lastNode.connect(amp);
  connectVoiceOutput(
    ctx,
    graph,
    amp,
    pan,
    isLong ? 0.62 : 0.3,
    isLong ? 0.16 : 0.18
  );

  osc.start(t);
  osc.stop(t + dur + (isLong ? 0.26 : 0.09));
}

export function scheduleEvent(
  ctx: BaseAudioContext,
  graph: MasterAudioGraph,
  ev: MusicEvent,
  startTime: number,
  beatSec: number,
  synthOpts: SynthContextOptions = { timbre: "sawtooth" }
): void {
  const t = Math.max(0.001, startTime);
  const dur = Math.max(0.03, ev.duration * beatSec);
  const hz = clampHz(ev.hz);
  const vel = Math.max(0.02, Math.min(1, ev.velocity));
  const cutoff = Math.max(0.05, Math.min(1, ev.cutoff ?? 0.6));
  const pan = ev.pan ?? 0;
  const timbre = synthOpts.timbre ?? "sawtooth";

  // Synthesized percussion voices remain consistent across timbre kits
  if (ev.kind === "drum") {
    switch (ev.voice) {
      case "kick": {
        const kickHz = Math.max(40, Math.min(78, hz));
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(kickHz * 3.2, t);
        osc.frequency.exponentialRampToValueAtTime(kickHz, t + 0.055);
        osc.frequency.exponentialRampToValueAtTime(kickHz * 0.88, t + 0.24);

        const amp = ctx.createGain();
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.linearRampToValueAtTime(vel * 0.72, t + 0.004);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);

        osc.connect(amp);
        connectVoiceOutput(ctx, graph, amp, 0, 0.02, 0);

        osc.start(t);
        osc.stop(t + 0.3);
        return;
      }

      case "snare": {
        const noise = ctx.createBufferSource();
        noise.buffer = graph.noiseBuffer;

        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.setValueAtTime(1100, t);

        const nAmp = ctx.createGain();
        nAmp.gain.setValueAtTime(vel * 0.32, t);
        nAmp.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

        noise.connect(hp);
        hp.connect(nAmp);
        connectVoiceOutput(ctx, graph, nAmp, pan, 0.22, 0.06);

        const body = ctx.createOscillator();
        body.type = "triangle";
        body.frequency.setValueAtTime(195, t);
        body.frequency.exponentialRampToValueAtTime(110, t + 0.06);
        const bAmp = ctx.createGain();
        bAmp.gain.setValueAtTime(vel * 0.26, t);
        bAmp.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);

        body.connect(bAmp);
        connectVoiceOutput(ctx, graph, bAmp, pan, 0.1, 0);

        noise.start(t);
        noise.stop(t + 0.16);
        body.start(t);
        body.stop(t + 0.11);
        return;
      }

      case "hat": {
        const noise = ctx.createBufferSource();
        noise.buffer = graph.noiseBuffer;
        const hp = ctx.createBiquadFilter();
        hp.type = "highpass";
        hp.frequency.setValueAtTime(ev.accent ? 6200 : 7600, t);

        const len = ev.accent ? 0.13 : 0.045;
        const amp = ctx.createGain();
        amp.gain.setValueAtTime(vel * 0.22, t);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + len);

        noise.connect(hp);
        hp.connect(amp);
        connectVoiceOutput(ctx, graph, amp, pan, 0.08, 0.04);

        noise.start(t);
        noise.stop(t + len + 0.02);
        return;
      }

      case "perc": {
        const carrier = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modG = ctx.createGain();
        carrier.type = "sine";
        mod.type = "sine";
        carrier.frequency.setValueAtTime(hz, t);
        mod.frequency.setValueAtTime(hz * 2.41, t);
        modG.gain.setValueAtTime(hz * 1.9, t);
        modG.gain.exponentialRampToValueAtTime(0.1, t + 0.055);

        const amp = ctx.createGain();
        amp.gain.setValueAtTime(0.0001, t);
        amp.gain.linearRampToValueAtTime(vel * 0.26, t + 0.002);
        amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);

        mod.connect(modG);
        modG.connect(carrier.frequency);
        carrier.connect(amp);
        connectVoiceOutput(ctx, graph, amp, pan, 0.18, 0.22);

        carrier.start(t);
        mod.start(t);
        carrier.stop(t + 0.1);
        mod.stop(t + 0.1);
        return;
      }
    }
  }

  // Tight sub/bass foundation stays warm & clean across kits (with upright pluck flavor in plucked)
  if (ev.voice === "sub" || ev.voice === "bass") {
    if (timbre === "plucked" && ev.voice === "bass") {
      scheduleKarplusPluck(ctx, graph, hz, t, dur, vel * 0.9, 0.28, 0, 0.08, 0);
      return;
    }
    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    osc.type = "sine";
    harm.type =
      timbre === "sawtooth" || timbre === "square" ? timbre : "triangle";
    osc.frequency.setValueAtTime(hz, t);
    harm.frequency.setValueAtTime(
      hz * (timbre === "sawtooth" || timbre === "square" ? 1 : 2),
      t
    );

    const hGain = ctx.createGain();
    hGain.gain.value =
      ev.voice === "sub"
        ? 0.14
        : timbre === "sawtooth" || timbre === "square"
        ? 0.24
        : 0.2;

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(ev.voice === "sub" ? 240 : 420, t);

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.linearRampToValueAtTime(vel * 0.42, t + 0.01);
    amp.gain.setValueAtTime(vel * 0.36, t + Math.max(0.02, dur * 0.72));
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.04);

    osc.connect(filter);
    harm.connect(hGain);
    hGain.connect(filter);
    filter.connect(amp);
    connectVoiceOutput(ctx, graph, amp, 0, 0.04, 0.0);

    osc.start(t);
    harm.start(t);
    osc.stop(t + dur + 0.06);
    harm.stop(t + dur + 0.06);
    return;
  }

  // Dispatch pitched melodic/harmonic voices by selected Timbre / Waveform
  const isLongVoice = ev.voice === "drone" || ev.voice === "pad";

  if (
    timbre === "sine" ||
    timbre === "triangle" ||
    timbre === "sawtooth" ||
    timbre === "square"
  ) {
    scheduleWaveVoice(
      ctx,
      graph,
      timbre,
      hz,
      t,
      dur,
      vel,
      cutoff,
      pan,
      ev.accent,
      isLongVoice
    );
    return;
  }

  if (timbre === "sethares") {
    scheduleSetharesSpectral(
      ctx,
      graph,
      hz,
      t,
      dur,
      vel,
      pan,
      synthOpts.scale,
      isLongVoice
    );
    return;
  }

  if (timbre === "plucked") {
    if (isLongVoice) {
      scheduleBowedString(
        ctx,
        graph,
        hz,
        t,
        dur,
        vel,
        cutoff,
        pan,
        ev.voice === "drone"
      );
    } else if (ev.voice === "bell" || ev.voice === "glass") {
      scheduleRhodes(
        ctx,
        graph,
        hz,
        t,
        dur,
        vel * 0.9,
        Math.min(1, cutoff + 0.15),
        pan,
        false
      );
    } else {
      scheduleKarplusPluck(ctx, graph, hz, t, dur, vel, cutoff, pan);
    }
    return;
  }

  if (timbre === "epiano") {
    if (ev.voice === "drone") {
      scheduleBowedString(ctx, graph, hz, t, dur, vel * 0.9, 0.35, pan, true);
    } else {
      scheduleRhodes(ctx, graph, hz, t, dur, vel, cutoff, pan, isLongVoice);
    }
    return;
  }

  scheduleAnalog(ctx, graph, hz, t, dur, vel, cutoff, pan, ev.accent, isLongVoice);
}

export function auditionNote(
  ctx: AudioContext,
  graph: MasterAudioGraph,
  hz: number,
  durationSec = 0.85,
  velocity = 0.72,
  startTime?: number,
  synthOpts: SynthContextOptions = { timbre: "sawtooth" }
): void {
  const t = startTime ?? ctx.currentTime + 0.008;
  scheduleEvent(
    ctx,
    graph,
    {
      time: 0,
      duration: durationSec,
      degree: 0,
      degreeIndex: 0,
      octave: 0,
      hz,
      ratioStr: null,
      velocity,
      voice: "pluck",
      pan: 0,
      cutoff: 0.72,
      accent: false,
      kind: "note",
    },
    t,
    1.0,
    synthOpts
  );
}

export function auditionChord(
  ctx: AudioContext,
  graph: MasterAudioGraph,
  hzList: number[],
  synthOpts: SynthContextOptions = { timbre: "sawtooth" }
): void {
  const now = ctx.currentTime + 0.008;
  hzList.forEach((hz, idx) => {
    const pan = hzList.length > 1 ? (idx / (hzList.length - 1)) * 0.8 - 0.4 : 0;
    scheduleEvent(
      ctx,
      graph,
      {
        time: 0,
        duration: 1.7,
        degree: idx,
        degreeIndex: idx,
        octave: 0,
        hz,
        ratioStr: null,
        velocity: 0.6,
        voice: "pad",
        pan,
        cutoff: 0.68,
        accent: false,
        kind: "note",
      },
      now + idx * 0.04,
      1.0,
      synthOpts
    );
  });
}
