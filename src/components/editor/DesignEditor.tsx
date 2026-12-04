"use client";

import React, { useState } from "react";
import {
  Sparkles,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  ArrowLeftRight,
  Image as ImageIcon,
  Check,
  Wand2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import {
  FONT_CATALOG,
  isDarkHex,
  isTwoColumnLayout,
  type DesignSpec,
  type FontId,
} from "@/lib/schemas/design";
import type { SectionId } from "@/lib/schemas/resume";
import { DESIGN_PRESETS } from "@/lib/presets";
import { refineDesignLocally } from "@/lib/local/localStyleRefiner";
import { extractDesignFromImageLocally } from "@/lib/local/localDesignExtractor";
import type { EngineMode, ReferenceApplyScope } from "@/components/upload/UploadModals";

interface DesignEditorProps {
  design: DesignSpec;
  engineMode: EngineMode;
  onChange: (next: DesignSpec) => void;
  onOpenReferenceModal: () => void;
  referenceImageDataUrl: string | null;
  referenceFileName: string | null;
  showReferenceCompare: boolean;
  onToggleReferenceCompare: () => void;
  onNotify?: (msg: string) => void;
}

const ACCENT_SWATCHES = [
  "#18181B",
  "#1D4ED8",
  "#0F766E",
  "#78350F",
  "#1E293B",
  "#4338CA",
  "#9F1239",
  "#065F46",
];

const QUICK_REFINE_PROMPTS = [
  "Dark charcoal sidebar with crisp white text & contact icons",
  "Full-width navy top banner over a 2-column body",
  "Swiss left date column with timeline dots",
  "Warm serif editorial headings, airy spacing",
];

const SECTION_LABELS: Record<SectionId, string> = {
  summary: "Summary",
  experience: "Experience",
  projects: "Projects",
  education: "Education",
  skills: "Skills",
  certifications: "Certifications",
  languages: "Languages",
  custom: "Custom Sections",
};

const SESSION_KEY_STORAGE = "kanso_session_gemini_key";
const labelCls = "block text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5";
const selectCls =
  "w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 focus:border-zinc-900 dark:focus:border-zinc-400 focus:outline-none";

export function DesignEditor({
  design,
  engineMode,
  onChange,
  onOpenReferenceModal,
  referenceImageDataUrl,
  referenceFileName,
  showReferenceCompare,
  onToggleReferenceCompare,
  onNotify,
}: DesignEditorProps) {
  const [refinePrompt, setRefinePrompt] = useState("");
  const [refining, setRefining] = useState(false);
  const [reapplyingRef, setReapplyingRef] = useState(false);
  const [refineError, setRefineError] = useState<string | null>(null);

  const handleReapplyReferenceLocally = async (scope: ReferenceApplyScope) => {
    if (!referenceImageDataUrl) return;
    setReapplyingRef(true);
    try {
      const extracted = await extractDesignFromImageLocally(referenceImageDataUrl);
      const nextDesign: DesignSpec =
        scope === "layout-only"
          ? {
              ...extracted,
              palette: design.palette,
              photo: {
                ...extracted.photo,
                enabled: design.photo.enabled || extracted.photo.enabled,
              },
              extractedNotes: "Re-applied reference layout & style only (kept your current colors).",
            }
          : {
              ...extracted,
              photo: {
                ...extracted.photo,
                enabled: design.photo.enabled || extracted.photo.enabled,
              },
            };
      onChange(nextDesign);
      onNotify?.(
        scope === "layout-and-colors"
          ? `Applied reference layout + colors (${extracted.name})`
          : `Applied reference layout only (kept current colors)`
      );
    } finally {
      setReapplyingRef(false);
    }
  };

  const isTwoCol = isTwoColumnLayout(design.layout);
  const isBannerTwoCol = design.layout === "banner-two-column-left";

  const applyPreset = (preset: DesignSpec) => {
    onChange({
      ...preset,
      photo: {
        ...preset.photo,
        enabled: design.photo.enabled || preset.photo.enabled,
      },
    });
  };

  const setLayout = (layout: DesignSpec["layout"]) => {
    const nextIsTwoCol = isTwoColumnLayout(layout);
    let main = [...design.sections.main];
    let sidebar = [...design.sections.sidebar];

    if (nextIsTwoCol && sidebar.length === 0) {
      sidebar = ["skills", "education", "certifications", "languages"];
      main = main.filter((s) => !sidebar.includes(s));
    } else if (!nextIsTwoCol && sidebar.length > 0) {
      main = [...main, ...sidebar];
      sidebar = [];
    }

    const nextDatePlacement =
      layout === "swiss-date-column"
        ? "left-column"
        : design.decorations.datePlacement === "left-column"
        ? "right"
        : design.decorations.datePlacement;

    onChange({
      ...design,
      id: "custom",
      layout,
      photo: {
        ...design.photo,
        placement:
          layout === "banner-two-column-left"
            ? "header-right"
            : nextIsTwoCol
            ? "sidebar-top"
            : "header-right",
      },
      decorations: {
        ...design.decorations,
        datePlacement: nextDatePlacement,
      },
      sections: { ...design.sections, main, sidebar },
    });
  };

  const handleSidebarBgChange = (hex: string) => {
    const upper = hex.toUpperCase();
    const dark = isDarkHex(upper);
    onChange({
      ...design,
      id: "custom",
      palette: {
        ...design.palette,
        sidebarBackground: upper,
        sidebarTextPrimary: dark ? "#F8FAFC" : design.palette.textPrimary,
        sidebarTextMuted: dark ? "#CBD5E1" : design.palette.textMuted,
        sidebarAccent: dark ? "#93C5FD" : design.palette.accent,
      },
    });
  };

  const handleHeaderBgChange = (hex: string) => {
    const upper = hex.toUpperCase();
    const dark = isDarkHex(upper);
    onChange({
      ...design,
      id: "custom",
      palette: {
        ...design.palette,
        headerBackground: upper,
        headerText: dark ? "#FFFFFF" : "#111827",
      },
    });
  };

  const handleRefineStyle = async (promptOverride?: string) => {
    const text = (promptOverride ?? refinePrompt).trim();
    if (!text) return;
    setRefineError(null);

    if (engineMode === "local") {
      const updated = refineDesignLocally(design, text);
      onChange(updated);
      setRefinePrompt("");
      onNotify?.("Style updated locally (Ctrl+Z to undo)");
      return;
    }

    setRefining(true);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const sessionKey =
        typeof window !== "undefined" ? window.sessionStorage.getItem(SESSION_KEY_STORAGE) : null;
      if (sessionKey) headers["x-gemini-api-key"] = sessionKey;

      const res = await fetch("/api/refine-design", {
        method: "POST",
        headers,
        body: JSON.stringify({
          design,
          instruction: text,
          mode: engineMode,
          referenceImageDataUrl,
        }),
      });
      const data = (await res.json()) as { design?: DesignSpec; notice?: string; error?: string };
      if (!res.ok || !data.design) {
        throw new Error(data.error || "Failed to refine design.");
      }
      onChange(data.design);
      setRefinePrompt("");
      onNotify?.(data.notice || "Style updated (Ctrl+Z to undo)");
    } catch (err) {
      setRefineError(err instanceof Error ? err.message : "Failed to refine style.");
    } finally {
      setRefining(false);
    }
  };

  const moveSection = (col: "main" | "sidebar", idx: number, dir: -1 | 1) => {
    const list = [...design.sections[col]];
    const target = idx + dir;
    if (target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    onChange({ ...design, sections: { ...design.sections, [col]: list } });
  };

  const swapSectionColumn = (col: "main" | "sidebar", secId: SectionId) => {
    const other = col === "main" ? "sidebar" : "main";
    onChange({
      ...design,
      sections: {
        ...design.sections,
        [col]: design.sections[col].filter((s) => s !== secId),
        [other]: [...design.sections[other], secId],
      },
    });
  };

  const toggleHidden = (secId: SectionId) => {
    const hidden = design.sections.hidden.includes(secId)
      ? design.sections.hidden.filter((s) => s !== secId)
      : [...design.sections.hidden, secId];
    onChange({ ...design, sections: { ...design.sections, hidden } });
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Match Reference Design CTA */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-2.5">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            <Sparkles className="w-3.5 h-3.5 text-zinc-700" />
            Match Reference UI Design
          </div>
          <p className="text-[11px] text-zinc-500 mt-0.5 leading-relaxed">
            Upload a screenshot, image, or PDF — AI extracts dark/light sidebars, banners, icons,
            timelines, colors &amp; typography.
          </p>
        </div>

        {referenceImageDataUrl && (
          <div className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-2.5 space-y-2.5">
            <div className="flex items-center gap-2.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={referenceImageDataUrl}
                alt="Uploaded reference thumbnail"
                className="w-11 h-14 object-cover rounded border border-zinc-200 bg-white shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-900">
                  <ImageIcon className="w-3 h-3 text-zinc-500 shrink-0" />
                  <span className="truncate">{referenceFileName || "Reference image"}</span>
                </div>
                <div className="text-[10px] text-emerald-700 font-medium mt-0.5">
                  ✓ Reference style applied live on right preview
                </div>
                <button
                  type="button"
                  onClick={onToggleReferenceCompare}
                  className="text-[11px] font-medium text-zinc-700 hover:text-zinc-900 underline underline-offset-2 mt-1"
                >
                  {showReferenceCompare ? "Hide Side-by-Side Compare" : "Compare Side-by-Side"}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={reapplyingRef}
                onClick={() => handleReapplyReferenceLocally("layout-and-colors")}
                className="rounded-md bg-zinc-900 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-zinc-800 disabled:opacity-50 transition-colors"
              >
                {reapplyingRef ? "Applying..." : "Apply Layout + Colors"}
              </button>
              <button
                type="button"
                disabled={reapplyingRef}
                onClick={() => handleReapplyReferenceLocally("layout-only")}
                className="rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-800 hover:border-zinc-900 disabled:opacity-50 transition-colors"
              >
                Layout Style Only
              </button>
            </div>
          </div>
        )}

        {design.extractedNotes && (
          <p className="text-[11px] text-zinc-600 dark:text-zinc-400 bg-zinc-50 dark:bg-zinc-950 border border-zinc-100 dark:border-zinc-800 rounded px-2.5 py-1.5">
            <span className="font-medium text-zinc-800">Style notes:</span> {design.extractedNotes}
          </p>
        )}

        <button
          type="button"
          onClick={onOpenReferenceModal}
          className={`w-full rounded-md px-3 py-2 text-xs font-medium transition-colors ${
            referenceImageDataUrl
              ? "border border-zinc-300 bg-white text-zinc-800 hover:border-zinc-900"
              : "bg-zinc-900 text-white hover:bg-zinc-800"
          }`}
        >
          {referenceImageDataUrl ? "Upload Different Reference" : "Upload Reference Image / PDF"}
        </button>
      </div>

      {/* Natural-Language Refine Style Box */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            <Wand2 className="w-3.5 h-3.5 text-zinc-700" />
            Quick Style Tweaks
          </div>
          <span className="text-[10px] text-zinc-400">
            {engineMode === "local" ? "Offline · Instant" : "Gemini + Local fallback"}
          </span>
        </div>
        <div className="flex gap-1.5">
          <input
            value={refinePrompt}
            onChange={(e) => setRefinePrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !refining) handleRefineStyle();
            }}
            placeholder='e.g. "Dark navy sidebar, add icons, tighter spacing"'
            className="flex-1 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-zinc-900 dark:focus:border-zinc-400 focus:outline-none"
          />
          <button
            type="button"
            disabled={refining || !refinePrompt.trim()}
            onClick={() => handleRefineStyle()}
            className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-45 shrink-0 flex items-center gap-1"
          >
            {refining ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : "Apply"}
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_REFINE_PROMPTS.map((chip) => (
            <button
              key={chip}
              type="button"
              disabled={refining}
              onClick={() => handleRefineStyle(chip)}
              className="rounded-full border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-700 px-2 py-0.5 text-[10px] text-zinc-600 dark:text-zinc-300 transition-colors text-left"
            >
              {chip}
            </button>
          ))}
        </div>

        {refineError && (
          <div className="flex items-start gap-1.5 rounded-md border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{refineError}</span>
          </div>
        )}
      </div>

      {/* Curated Minimalist Presets */}
      <div>
        <label className={labelCls}>Minimalist Presets</label>
        <div className="grid grid-cols-2 gap-2">
          {DESIGN_PRESETS.map((preset) => {
            const active = design.id === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => applyPreset(preset)}
                className={`text-left rounded-lg border p-2.5 transition-all ${
                  active
                    ? "border-zinc-900 dark:border-zinc-100 bg-zinc-900/[0.03] dark:bg-zinc-100/[0.06] ring-1 ring-zinc-900 dark:ring-zinc-100"
                    : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-400 dark:hover:border-zinc-600"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">{preset.name}</span>
                  {active && <Check className="w-3.5 h-3.5 text-zinc-900 shrink-0" />}
                </div>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <span
                    className="w-3 h-3 rounded-full border border-zinc-200 shrink-0"
                    style={{
                      backgroundColor: isDarkHex(preset.palette.sidebarBackground)
                        ? preset.palette.sidebarBackground
                        : preset.palette.accent,
                    }}
                  />
                  <span className="text-[10px] text-zinc-500 truncate">
                    {isTwoColumnLayout(preset.layout) ? "2-Col" : "1-Col"} ·{" "}
                    {FONT_CATALOG[preset.typography.headingFont].label}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Layout & Page */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-3">
        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Layout &amp; Spacing</div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="col-span-2">
            <label className={labelCls}>Layout Archetype</label>
            <select
              className={selectCls}
              value={design.layout}
              onChange={(e) => setLayout(e.target.value as DesignSpec["layout"])}
            >
              <option value="single-column">Single Column (Minimal)</option>
              <option value="split-header-single">Single Column + Split Header</option>
              <option value="swiss-date-column">Swiss Grid (Left Date Column)</option>
              <option value="two-column-left-sidebar">Two Column (Left Sidebar)</option>
              <option value="two-column-right-sidebar">Two Column (Right Sidebar)</option>
              <option value="banner-two-column-left">Full-Width Banner + Two Column</option>
            </select>
          </div>

          {isTwoCol && (
            <div className="col-span-2">
              <div className="flex justify-between">
                <label className={labelCls}>Sidebar Width</label>
                <span className="text-[11px] text-zinc-500">{design.sidebarWidthPercent}%</span>
              </div>
              <input
                type="range"
                min={25}
                max={38}
                value={design.sidebarWidthPercent}
                onChange={(e) =>
                  onChange({ ...design, sidebarWidthPercent: Number(e.target.value) })
                }
                className="w-full accent-zinc-900"
              />
            </div>
          )}

          <div>
            <label className={labelCls}>Density</label>
            <select
              className={selectCls}
              value={design.density}
              onChange={(e) =>
                onChange({ ...design, density: e.target.value as DesignSpec["density"] })
              }
            >
              <option value="compact">Compact</option>
              <option value="balanced">Balanced</option>
              <option value="airy">Airy</option>
            </select>
          </div>

          <div>
            <label className={labelCls}>Page Size</label>
            <select
              className={selectCls}
              value={design.pageSize}
              onChange={(e) =>
                onChange({ ...design, pageSize: e.target.value as DesignSpec["pageSize"] })
              }
            >
              <option value="A4">A4 (International)</option>
              <option value="Letter">US Letter</option>
            </select>
          </div>
        </div>
      </div>

      {/* Colors */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-3">
        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Color Palette</div>

        <div>
          <label className={labelCls}>Accent Quick Swatches</label>
          <div className="flex flex-wrap gap-2">
            {ACCENT_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() =>
                  onChange({
                    ...design,
                    id: "custom",
                    palette: {
                      ...design.palette,
                      accent: hex,
                      sidebarAccent: isDarkHex(design.palette.sidebarBackground)
                        ? design.palette.sidebarAccent
                        : hex,
                    },
                  })
                }
                className={`w-6 h-6 rounded-full border transition-transform ${
                  design.palette.accent.toUpperCase() === hex
                    ? "scale-110 ring-2 ring-zinc-900 ring-offset-1 border-white"
                    : "border-zinc-200 hover:scale-105"
                }`}
                style={{ backgroundColor: hex }}
                title={hex}
              />
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className={labelCls}>Accent</label>
            <div className="flex items-center gap-2 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1">
              <input
                type="color"
                value={design.palette.accent}
                onChange={(e) =>
                  onChange({
                    ...design,
                    id: "custom",
                    palette: { ...design.palette, accent: e.target.value.toUpperCase() },
                  })
                }
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="text-[11px] font-mono text-zinc-600">{design.palette.accent}</span>
            </div>
          </div>

          <div>
            <label className={labelCls}>Sidebar Bg</label>
            <div className="flex items-center gap-2 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1">
              <input
                type="color"
                value={design.palette.sidebarBackground}
                onChange={(e) => handleSidebarBgChange(e.target.value)}
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="text-[11px] font-mono text-zinc-600">
                {design.palette.sidebarBackground}
              </span>
            </div>
          </div>

          {(isBannerTwoCol ||
            design.header.style === "tinted-band" ||
            design.header.style === "full-bleed-banner") && (
            <div>
              <label className={labelCls}>Banner Bg</label>
              <div className="flex items-center gap-2 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1">
                <input
                  type="color"
                  value={design.palette.headerBackground}
                  onChange={(e) => handleHeaderBgChange(e.target.value)}
                  className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                />
                <span className="text-[11px] font-mono text-zinc-600">
                  {design.palette.headerBackground}
                </span>
              </div>
            </div>
          )}

          <div>
            <label className={labelCls}>Primary Text</label>
            <div className="flex items-center gap-2 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1">
              <input
                type="color"
                value={design.palette.textPrimary}
                onChange={(e) =>
                  onChange({
                    ...design,
                    id: "custom",
                    palette: { ...design.palette, textPrimary: e.target.value.toUpperCase() },
                  })
                }
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="text-[11px] font-mono text-zinc-600">
                {design.palette.textPrimary}
              </span>
            </div>
          </div>

          <div>
            <label className={labelCls}>Dividers</label>
            <div className="flex items-center gap-2 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2 py-1">
              <input
                type="color"
                value={design.palette.divider}
                onChange={(e) =>
                  onChange({
                    ...design,
                    id: "custom",
                    palette: { ...design.palette, divider: e.target.value.toUpperCase() },
                  })
                }
                className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
              />
              <span className="text-[11px] font-mono text-zinc-600">{design.palette.divider}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Typography */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-3">
        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Typography</div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className={labelCls}>Heading Font</label>
            <select
              className={selectCls}
              value={design.typography.headingFont}
              onChange={(e) =>
                onChange({
                  ...design,
                  id: "custom",
                  typography: { ...design.typography, headingFont: e.target.value as FontId },
                })
              }
            >
              {Object.values(FONT_CATALOG).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Body Font</label>
            <select
              className={selectCls}
              value={design.typography.bodyFont}
              onChange={(e) =>
                onChange({
                  ...design,
                  id: "custom",
                  typography: { ...design.typography, bodyFont: e.target.value as FontId },
                })
              }
            >
              {Object.values(FONT_CATALOG).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <div className="flex justify-between">
              <label className={labelCls}>Name Size</label>
              <span className="text-[11px] text-zinc-500">{design.typography.nameSizePt}pt</span>
            </div>
            <input
              type="range"
              min={18}
              max={31}
              step={1}
              value={design.typography.nameSizePt}
              onChange={(e) =>
                onChange({
                  ...design,
                  typography: { ...design.typography, nameSizePt: Number(e.target.value) },
                })
              }
              className="w-full accent-zinc-900"
            />
          </div>
          <div>
            <div className="flex justify-between">
              <label className={labelCls}>Body Size</label>
              <span className="text-[11px] text-zinc-500">{design.typography.bodySizePt}pt</span>
            </div>
            <input
              type="range"
              min={8.5}
              max={11.2}
              step={0.1}
              value={design.typography.bodySizePt}
              onChange={(e) =>
                onChange({
                  ...design,
                  typography: { ...design.typography, bodySizePt: Number(e.target.value) },
                })
              }
              className="w-full accent-zinc-900"
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-4 pt-0.5">
          <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={design.typography.sectionTitleUppercase}
              onChange={(e) =>
                onChange({
                  ...design,
                  typography: { ...design.typography, sectionTitleUppercase: e.target.checked },
                })
              }
              className="accent-zinc-900 rounded"
            />
            Uppercase titles
          </label>
          <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={design.header.showContactIcons}
              onChange={(e) =>
                onChange({
                  ...design,
                  header: { ...design.header, showContactIcons: e.target.checked },
                })
              }
              className="accent-zinc-900 rounded"
            />
            Contact icons
          </label>
        </div>
      </div>

      {/* Header & Visual Accents */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-3">
        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Header, Timelines &amp; Accents</div>
        <div className="grid grid-cols-2 gap-2.5">
          {!isTwoCol && (
            <>
              <div>
                <label className={labelCls}>Header Align</label>
                <select
                  className={selectCls}
                  value={design.header.alignment}
                  onChange={(e) =>
                    onChange({
                      ...design,
                      header: {
                        ...design.header,
                        alignment: e.target.value as DesignSpec["header"]["alignment"],
                      },
                    })
                  }
                >
                  <option value="left">Left</option>
                  <option value="center">Centered</option>
                  <option value="split">Split (Name / Contact)</option>
                </select>
              </div>
              <div>
                <label className={labelCls}>Header Style</label>
                <select
                  className={selectCls}
                  value={design.header.style}
                  onChange={(e) =>
                    onChange({
                      ...design,
                      header: {
                        ...design.header,
                        style: e.target.value as DesignSpec["header"]["style"],
                      },
                    })
                  }
                >
                  <option value="bottom-border">Bottom Rule</option>
                  <option value="clean">Minimal Clean</option>
                  <option value="accent-left">Left Accent Bar</option>
                  <option value="tinted-band">Tinted Header Card</option>
                  <option value="full-bleed-banner">Full-Bleed Top Banner</option>
                </select>
              </div>
            </>
          )}
          <div>
            <label className={labelCls}>Section Icon Badge</label>
            <select
              className={selectCls}
              value={design.decorations.sectionIconStyle}
              onChange={(e) =>
                onChange({
                  ...design,
                  decorations: {
                    ...design.decorations,
                    sectionIconStyle: e.target
                      .value as DesignSpec["decorations"]["sectionIconStyle"],
                  },
                })
              }
            >
              <option value="none">None</option>
              <option value="diamond">Rotated Diamond (◆)</option>
              <option value="circle">Circle Badge (●)</option>
              <option value="square">Square Badge (■)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Entry Style</label>
            <select
              className={selectCls}
              value={design.decorations.entryStyle}
              onChange={(e) =>
                onChange({
                  ...design,
                  decorations: {
                    ...design.decorations,
                    entryStyle: e.target.value as DesignSpec["decorations"]["entryStyle"],
                  },
                })
              }
            >
              <option value="clean">Clean Minimal</option>
              <option value="timeline-diamonds">Timeline Diamonds (◆)</option>
              <option value="timeline-dots">Timeline Dots (●)</option>
              <option value="left-rule">Left Accent Rule</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Date Placement</label>
            <select
              className={selectCls}
              value={design.decorations.datePlacement}
              onChange={(e) =>
                onChange({
                  ...design,
                  decorations: {
                    ...design.decorations,
                    datePlacement: e.target.value as DesignSpec["decorations"]["datePlacement"],
                  },
                })
              }
            >
              <option value="right">Right-Aligned</option>
              <option value="below-title">Below Title</option>
              <option value="left-column">Left Swiss Column</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Section Divider</label>
            <select
              className={selectCls}
              value={design.decorations.sectionDivider}
              onChange={(e) =>
                onChange({
                  ...design,
                  decorations: {
                    ...design.decorations,
                    sectionDivider: e.target.value as DesignSpec["decorations"]["sectionDivider"],
                  },
                })
              }
            >
              <option value="thin-line">Thin Hairline</option>
              <option value="accent-bar">Short Accent Bar</option>
              <option value="left-accent">Left Accent Notch</option>
              <option value="none">None (Pure Type)</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Skills Display</label>
            <select
              className={selectCls}
              value={design.decorations.skillStyle}
              onChange={(e) =>
                onChange({
                  ...design,
                  decorations: {
                    ...design.decorations,
                    skillStyle: e.target.value as DesignSpec["decorations"]["skillStyle"],
                  },
                })
              }
            >
              <option value="inline-comma">Inline Comma</option>
              <option value="bullet-list">Bullet List</option>
              <option value="pills">Minimal Pills</option>
              <option value="accent-pills">Accent Pills</option>
              <option value="clean-list">Stacked List</option>
              <option value="two-col-list">2-Column Grid</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Bullet Style</label>
            <select
              className={selectCls}
              value={design.decorations.bulletStyle}
              onChange={(e) =>
                onChange({
                  ...design,
                  decorations: {
                    ...design.decorations,
                    bulletStyle: e.target.value as DesignSpec["decorations"]["bulletStyle"],
                  },
                })
              }
            >
              <option value="disc">Classic Dot (•)</option>
              <option value="dash">Editorial Dash (–)</option>
              <option value="none">No Bullets</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Contact Style</label>
            <select
              className={selectCls}
              value={design.header.contactStyle}
              onChange={(e) =>
                onChange({
                  ...design,
                  header: {
                    ...design.header,
                    contactStyle: e.target.value as DesignSpec["header"]["contactStyle"],
                  },
                })
              }
            >
              <option value="inline-dots">Inline Dots</option>
              <option value="inline-pipes">Inline Pipes</option>
              <option value="stacked">Stacked Lines</option>
              <option value="labeled-stacked">Labeled (Address / Phone / E-mail)</option>
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-4 pt-1">
          <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={design.decorations.hideSummaryTitle}
              onChange={(e) =>
                onChange({
                  ...design,
                  decorations: { ...design.decorations, hideSummaryTitle: e.target.checked },
                })
              }
              className="accent-zinc-900 rounded"
            />
            Hide Summary heading
          </label>
          <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={design.decorations.subtitleItalic}
              onChange={(e) =>
                onChange({
                  ...design,
                  decorations: { ...design.decorations, subtitleItalic: e.target.checked },
                })
              }
              className="accent-zinc-900 rounded"
            />
            Italic company / school
          </label>
        </div>
      </div>

      {/* Section Ordering & Visibility */}
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3.5 space-y-3">
        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">Section Order &amp; Placement</div>

        {(["main", ...(isTwoCol ? (["sidebar"] as const) : [])] as const).map((col) => (
          <div key={col} className="space-y-1.5">
            {isTwoCol && (
              <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                {col === "main" ? "Main Column" : "Sidebar Column"}
              </div>
            )}
            {design.sections[col].map((secId, idx) => {
              const hidden = design.sections.hidden.includes(secId);
              return (
                <div
                  key={secId}
                  className={`flex items-center justify-between rounded border px-2.5 py-1.5 text-xs ${
                    hidden
                      ? "border-zinc-100 dark:border-zinc-800/60 bg-zinc-50 dark:bg-zinc-950 text-zinc-400 dark:text-zinc-600"
                      : "border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200"
                  }`}
                >
                  <span className={hidden ? "line-through" : "font-medium"}>
                    {SECTION_LABELS[secId]}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveSection(col, idx, -1)}
                      disabled={idx === 0}
                      className="p-1 text-zinc-400 hover:text-zinc-900 disabled:opacity-25"
                      title="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSection(col, idx, 1)}
                      disabled={idx === design.sections[col].length - 1}
                      className="p-1 text-zinc-400 hover:text-zinc-900 disabled:opacity-25"
                      title="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    {isTwoCol && (
                      <button
                        type="button"
                        onClick={() => swapSectionColumn(col, secId)}
                        className="p-1 text-zinc-400 hover:text-zinc-900"
                        title={`Move to ${col === "main" ? "sidebar" : "main"}`}
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleHidden(secId)}
                      className="p-1 text-zinc-400 hover:text-zinc-900"
                      title={hidden ? "Show section" : "Hide section"}
                    >
                      {hidden ? (
                        <EyeOff className="w-3.5 h-3.5" />
                      ) : (
                        <Eye className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
