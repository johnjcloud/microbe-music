export type JIMode = "lattice" | "generator" | "harmonic";

export type HarmonicPolarity = "otonal" | "utonal";

export type StyleId = "drone" | "minimalist" | "edm" | "idm";

export type DegreeRole =
  | "tonic"
  | "seed"
  | "anchor"
  | "consonant"
  | "color"
  | "tension";

export type VoiceId =
  | "drone"
  | "pad"
  | "bell"
  | "pluck"
  | "glass"
  | "bass"
  | "sub"
  | "acid"
  | "stab"
  | "fm"
  | "kick"
  | "snare"
  | "hat"
  | "perc";

export interface ParsedRatio {
  ok: boolean;
  error?: string;
  ratioStr?: string;
  num?: string;
  den?: string;
  decimal?: number;
  cents?: number;
  tenneyHeight?: number;
  oddLimit?: number;
  primeLimit?: number;
}

export interface ScaleDegree {
  index: number;
  num: string;
  den: string;
  ratioStr: string;
  decimal: number;
  cents: number;
  stepCents: number;
  hz: number;
  tenneyHeight: number;
  consonance: number;
  oddLimit: number;
  primeLimit: number;
  monzo: Record<string, number>;
  role: DegreeRole;
  origin: string;
}

export interface ScaleChord {
  degrees: number[];
  root: number;
  kind: "triad" | "tetrad";
  proportion: string;
  score: number;
  consonance: number;
  name: string;
}

export interface MosHint {
  size: number;
  pattern: string;
  stepCount: number;
}

export type ExportFormat = "scl" | "kbm" | "ascl" | "tun";

export interface IntervalCell {
  from: number;
  to: number;
  ratioStr: string;
  cents: number;
  tenneyHeight: number;
  consonance: number;
  wolf: boolean;
  wolfLabel: string | null;
}

export interface ExportedScaleFile {
  format: ExportFormat;
  extension: string;
  mime: string;
  filename: string;
  content: string;
}

export interface JIScale {
  mode: JIMode;
  seedRatioStr: string;
  periodStr: string;
  periodCents: number;
  periodFloat: number;
  baseHz: number;
  size: number;
  primeLimit: number;
  avgTenney: number;
  wolfCount: number;
  degrees: ScaleDegree[];
  chords: ScaleChord[];
  intervalMatrix: IntervalCell[][];
  mosSizes: MosHint[];
  meta: Record<string, string | number>;
}

export interface ScaleConfig {
  seedRatio: string;
  mode: JIMode;
  scaleSize: number;
  baseHz: number;
  period: string;
  anchorRatio?: string;
  minStepCents?: number;
  includeReciprocal?: boolean;
  downSteps?: number;
  polarity?: HarmonicPolarity;
}

export interface GenParams {
  density: number;
  tension: number;
  seed: number;
}

export interface MusicEvent {
  time: number;
  duration: number;
  degree: number | null;
  degreeIndex: number | null;
  octave: number;
  periodShift?: number;
  hz: number;
  ratioStr: string | null;
  cents?: number;
  tenneyHeight?: number;
  velocity: number;
  voice: VoiceId;
  pan: number;
  cutoff: number;
  accent: boolean;
  kind: "note" | "drum";
}

export interface StyleInfo {
  id: StyleId;
  name: string;
  tagline: string;
  defaultBpm: number;
  beatsPerBar: number;
}

export interface RatioPreset {
  ratio: string;
  name: string;
  flavor: string;
}

export interface FamousScalePreset {
  id: string;
  name: string;
  seedRatio: string;
  mode: JIMode;
  scaleSize: number;
  period: string;
  anchorRatio?: string;
  minStepCents?: number;
  includeReciprocal?: boolean;
  downSteps?: number;
  polarity?: HarmonicPolarity;
  era: string;
  flavor: string;
}
