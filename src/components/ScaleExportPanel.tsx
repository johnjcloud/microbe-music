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
    compat:
      "Self-contained 128-key table for u-he (Diva, Zebra), Serum, Omnisphere",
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
      triggerBlobDownload(
        new Blob([kbm.content], { type: kbm.mime }),
        kbm.filename
      );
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
    <section className="rounded-2xl border border-[#272B23] bg-[#141612] p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#23271F] pb-3">
        <div className="flex items-center gap-2">
          <FileCode2 className="h-3.5 w-3.5 text-[#5B9BD5]" />
          <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#A29B8D]">
            04 · Export Tuning Files
          </h2>
        </div>
        <span className="font-mono text-xs text-[#6E695E]">
          {exported.filename}
        </span>
      </div>

      {/* Format Tabs */}
      <div className="mb-3 grid grid-cols-2 gap-1 rounded-lg border border-[#242820] bg-[#0F110D] p-1 sm:grid-cols-4">
        {FORMAT_TABS.map((tab) => {
          const active = tab.id === format;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFormat(tab.id)}
              className={`rounded-md px-2.5 py-2 text-xs font-medium transition cursor-pointer ${
                active
                  ? "bg-[#1E221B] text-[#F2ECE0] ring-1 ring-[#E5A93C]/50"
                  : "text-[#6E695E] hover:text-[#F2ECE0]"
              }`}
            >
              <span>{tab.label}</span>{" "}
              <span className="font-mono text-[11px] opacity-80">
                {tab.ext}
              </span>
            </button>
          );
        })}
      </div>

      <p className="mb-4 text-xs text-[#A29B8D]">{activeMeta.compat}</p>

      {/* Root MIDI Mapping + Download Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#242820] bg-[#0F110D] p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#6E695E]">
            Root MIDI
          </span>
          <div className="flex flex-wrap gap-1">
            {ROOT_MIDI_OPTIONS.map((opt) => (
              <button
                key={opt.midi}
                type="button"
                onClick={() => setRootMidi(opt.midi)}
                className={`rounded border px-2 py-0.5 font-mono text-[11px] tabular-nums transition cursor-pointer ${
                  rootMidi === opt.midi
                    ? "border-[#E5A93C]/70 bg-[#E5A93C]/15 text-[#E5A93C]"
                    : "border-[#242820] bg-[#141612] text-[#6E695E] hover:text-[#F2ECE0]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-[11px] tabular-nums text-[#6E695E]">
            → {scale.baseHz} Hz
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyContent}
            className="flex items-center gap-1.5 rounded-lg border border-[#2C3127] bg-[#141612] px-3 py-1.5 text-xs font-medium text-[#A29B8D] transition hover:border-[#3A4034] hover:text-[#F2ECE0] cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#38D39F]" />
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
              className="flex items-center gap-1.5 rounded-lg border border-[#2C3127] bg-[#1B1E18] px-3 py-1.5 text-xs font-medium text-[#F2ECE0] transition hover:border-[#E5A93C] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              .scl + .kbm
            </button>
          )}

          <button
            type="button"
            onClick={downloadCurrent}
            className="flex items-center gap-1.5 rounded-lg border border-[#E5A93C]/60 bg-[#E5A93C]/16 px-3.5 py-1.5 text-xs font-semibold text-[#E5A93C] transition hover:bg-[#E5A93C]/26 cursor-pointer"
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
          className="flex items-center justify-between rounded-lg border border-[#242820] bg-[#0F110D] px-3 py-2 text-xs text-[#A29B8D] transition hover:text-[#F2ECE0] cursor-pointer"
        >
          <span>Inspect {activeMeta.ext} Preview</span>
          {showPreview ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setShowPaths((v) => !v)}
          className="flex items-center justify-between rounded-lg border border-[#242820] bg-[#0F110D] px-3 py-2 text-xs text-[#A29B8D] transition hover:text-[#F2ECE0] cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <FolderOpen className="h-3.5 w-3.5 text-[#E5A93C]" />
            DAW Tuning Folders
          </span>
          {showPaths ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {showPreview && (
        <pre className="mt-2 max-h-52 overflow-auto rounded-lg border border-[#242820] bg-[#0B0C0A] p-3 font-mono text-[11px] leading-relaxed text-[#A5D3BD]">
          {exported.content}
        </pre>
      )}

      {showPaths && (
        <div className="mt-2 space-y-1.5 rounded-lg border border-[#242820] bg-[#0B0C0A] p-3 font-mono text-[11px] text-[#A29B8D]">
          <div>
            <span className="text-[#E5A93C]">Ableton Live 12 (.ascl / .scl):</span>{" "}
            ~/Music/Ableton/User Library/Tunings/ (or drag onto Tuning sidebar)
          </div>
          <div>
            <span className="text-[#38D39F]">Surge XT (.scl / .kbm):</span>{" "}
            ~/Documents/Surge XT/tunings/ · Linux: ~/.local/share/surge-xt/tunings/
          </div>
          <div>
            <span className="text-[#5B9BD5]">u-he Diva / Zebra (.tun):</span>{" "}
            ~/Library/Application Support/u-he/Tunefiles/ · Linux: ~/.u-he/Tunefiles/
          </div>
          <div>
            <span className="text-[#B48EAD]">Vital / Serum / Pianoteq:</span>{" "}
            Load directly from any folder via Tuning / Advanced tab or drag-and-drop.
          </div>
        </div>
      )}
    </section>
  );
}
