declare module "./generated/index.js" {
  import type {
    ExportedScaleFile,
    ExportFormat,
    FamousScalePreset,
    GenParams,
    JIScale,
    MosHint,
    MusicEvent,
    ParsedRatio,
    RatioPreset,
    ScaleConfig,
    StyleId,
    StyleInfo,
  } from "./types";

  export function parseRatio(input: string): ParsedRatio;
  export function generateScale(config: ScaleConfig): JIScale;
  export function detectMosSizes(ratioStr: string, periodStr?: string): MosHint[];
  export function generateBar(
    scale: JIScale,
    styleId: StyleId,
    params: GenParams,
    barIndex: number
  ): MusicEvent[];
  export function exportScale(
    scale: JIScale,
    formatId: ExportFormat,
    opts?: { name?: string; rootMidi?: number }
  ): ExportedScaleFile;
  export function listStyles(): StyleInfo[];
  export function listRatioPresets(): RatioPreset[];
  export function listFamousScales(): FamousScalePreset[];
}
