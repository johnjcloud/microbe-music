import {
  detectMosSizes as cljsDetectMosSizes,
  exportScale as cljsExportScale,
  generateBar as cljsGenerateBar,
  generateScale as cljsGenerateScale,
  listFamousScales as cljsListFamousScales,
  listRatioPresets as cljsListRatioPresets,
  listStyles as cljsListStyles,
  parseRatio as cljsParseRatio,
} from "./generated/index.js";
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

export function parseRatio(input: string): ParsedRatio {
  return cljsParseRatio(input);
}

export function generateScale(config: ScaleConfig): JIScale {
  return cljsGenerateScale(config);
}

export function detectMosSizes(ratioStr: string, periodStr = "2:1"): MosHint[] {
  return cljsDetectMosSizes(ratioStr, periodStr);
}

export function generateBar(
  scale: JIScale,
  styleId: StyleId,
  params: GenParams,
  barIndex: number
): MusicEvent[] {
  return cljsGenerateBar(scale, styleId, params, barIndex);
}

export function listStyles(): StyleInfo[] {
  return cljsListStyles();
}

export function listRatioPresets(): RatioPreset[] {
  return cljsListRatioPresets();
}

export function listFamousScales(): FamousScalePreset[] {
  return cljsListFamousScales();
}

export function exportScale(
  scale: JIScale,
  formatId: ExportFormat,
  opts: { name?: string; rootMidi?: number } = {}
): ExportedScaleFile {
  return cljsExportScale(scale, formatId, opts);
}
