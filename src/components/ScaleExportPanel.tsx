"use client";

import React, { useMemo, useState } from "react";
import {
  Download,
  Copy,
  Check,
  FileCode2,
  FolderOpen,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { exportScale } from "@/engine/bridge";
import type { ExportFormat, JIScale } from "@/engine/types";
import { triggerBlobDownload } from "@/audio/wavExport";

interface ScaleExportPanelProps {
  scale: JIScale;
  scaleName: string;
}

const FORMAT_TABS: Array<{
  id: ExportFormat;
  label: string;
  ext: string;
  compat: string;
}> = [
  {
    id: "scl",
    label: "Scala",
    ext: ".scl",
    compat: "Universal: Surge XT, Vital, Pianoteq, Bitwig, Reaper, Kontakt",
  },
  {
    id: "kbm",
    label: "Key Map",
    ext: ".kbm",
    compat: "Pairs with .scl to anchor root MIDI note & reference Hz",
  },
  {
    id: "ascl",
    label: "Ableton 12",
    ext: ".ascl",
    compat: "Native Ableton Live 12 Tuning Systems with ratio piano-roll labels",
  },
  {
    id: "tun",
    label: "AnaMark",
    ext: ".tun",
    compat: "Self-contained 128-key table for u-he (Diva, Zebra), Serum, Omnisphere",
  },
];

const ROOT_MIDI_OPTIONS = [
  { midi: 57, label: "A3 (57)" },
  { midi: 60, label: "C4 (60)" },
  { midi: 69, label: "A4 (69)" },
  { midi: 48, label: "C3 (48)" },
];

export function ScaleExportPanel({ scale, scaleName }: ScaleExportPanelProps) {
  const [format, setFormat] = useState<ExportFormat>("scl");
  const [rootMidi, setRootMidi] = useState<number>(60);
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showPaths, setShowPaths] = useState(false);

  const exported = useMemo(
    () => exportScale(scale, format, { name: scaleName, rootMidi }),
    [scale, format, scaleName, rootMidi]
  );

  const activeMeta = FORMAT_TABS.find((t) => t.id === format) ?? FORMAT_TABS[0];

  function downloadCurrent() {
    const blob = new Blob([exported.content], { type: exported.mime });
    triggerBlobDownload(blob, exported.filename);
  }

  function downloadScalaPair() {
    const scl = exportScale(scale, "scl", { name: scaleName, rootMidi });
    const kbm = exportScale(scale, "kbm", { name: scaleName, rootMidi });
    triggerBlobDownload(new Blob([scl.content], { type: scl.mime }), scl.filename);
    window.setTimeout(() => {
      triggerBlobDownload(new Blob([kbm.content], { type: kbm.mime }), kbm.filename);
    }, 180);
  }

  async function copyContent() {
    try {
      await navigator.clipboard.writeText(exported.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-5 shadow-xl backdrop-blur">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileCode2 className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
            Export Tuning Files for DAWs & Synths
          </h2>
        </div>
        <span className="font-mono text-xs text-slate-400">
          {exported.filename}
        </span>
      </div>

      {/* Format Tabs */}
      <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/80 p-1 sm:grid-cols-4">
        {FORMAT_TABS.map((tab) => {
          const active = tab.id === format;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFormat(tab.id)}
              className={`rounded-lg px-2.5 py-2 text-xs font-medium transition cursor-pointer ${
                active
                  ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40"
                  : "text-slate-400 hover:bg-slate-900 hover:text-slate-200"
              }`}
            >
              <span>{tab.label}</span>{" "}
              <span className="font-mono text-[11px] opacity-80">{tab.ext}</span>
            </button>
          );
        })}
      </div>

      <p className="mb-4 text-xs text-slate-400">{activeMeta.compat}</p>

      {/* Root MIDI Mapping + Download Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-400">Root MIDI Key</span>
          <div className="flex flex-wrap gap-1">
            {ROOT_MIDI_OPTIONS.map((opt) => (
              <button
                key={opt.midi}
                type="button"
                onClick={() => setRootMidi(opt.midi)}
                className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition cursor-pointer ${
                  rootMidi === opt.midi
                    ? "border-amber-400/70 bg-amber-500/15 text-amber-200"
                    : "border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-[11px] text-slate-500">
            → {scale.baseHz} Hz
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyContent}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-500 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy
              </>
            )}
          </button>

          {format === "scl" && (
            <button
              type="button"
              onClick={downloadScalaPair}
              className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400 hover:text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              .scl + .kbm
            </button>
          )}

          <button
            type="button"
            onClick={downloadCurrent}
            className="flex items-center gap-1.5 rounded-lg border border-cyan-500/50 bg-cyan-500/20 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/30 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Download {activeMeta.ext}
          </button>
        </div>
      </div>

      {/* Collapsible File Preview & DAW Path Cheatsheet */}
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setShowPreview((v) => !v)}
          className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-xs text-slate-400 transition hover:text-slate-200 cursor-pointer"
        >
          <span>Inspect {activeMeta.ext} File Preview</span>
          {showPreview ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowPaths((v) => !v)}
          className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2 text-xs text-slate-400 transition hover:text-slate-200 cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <FolderOpen className="h-3.5 w-3.5 text-amber-400" />
            DAW Tuning Folder Paths
          </span>
          {showPaths ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {showPreview && (
        <pre className="mt-2 max-h-52 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-cyan-200/90">
          {exported.content}
        </pre>
      )}

      {showPaths && (
        <div className="mt-2 space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/90 p-3 font-mono text-[11px] text-slate-300">
          <div>
            <span className="text-amber-300">Ableton Live 12 (.ascl / .scl):</span>{" "}
            ~/Music/Ableton/User Library/Tunings/ (or drag onto Tuning sidebar)
          </div>
          <div>
            <span className="text-cyan-300">Surge XT (.scl / .kbm):</span>{" "}
            ~/Documents/Surge XT/tunings/ · Linux: ~/.local/share/surge-xt/tunings/
          </div>
          <div>
            <span className="text-emerald-300">u-he Diva / Zebra (.tun):</span>{" "}
            ~/Library/Application Support/u-he/Tunefiles/ · Linux: ~/.u-he/Tunefiles/
          </div>
          <div>
            <span className="text-violet-300">Vital / Serum / Pianoteq:</span>{" "}
            Load directly from any folder via Tuning / Advanced tab or drag-and-drop.
          </div>
        </div>
      )}
    </section>
  );
}
