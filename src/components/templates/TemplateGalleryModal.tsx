"use client";

import React, { useState } from "react";
import { X, Check, LayoutGrid, ShieldCheck } from "lucide-react";
import { ResumeRenderer } from "@/components/resume/ResumeRenderer";
import { RESUME_TEMPLATE_LIBRARY, type ResumePresetMeta } from "@/lib/presets";
import { SAMPLE_RESUME, type ResumeData } from "@/lib/schemas/resume";
import type { DesignSpec } from "@/lib/schemas/design";

interface TemplateGalleryModalProps {
  open: boolean;
  onClose: () => void;
  currentDesignId: string;
  resume: ResumeData;
  photoDataUrl: string | null;
  onSelectTemplate: (design: DesignSpec) => void;
}

type FilterKey = "all" | "single" | "two-column" | "banner-timeline" | "photo";

export function TemplateGalleryModal({
  open,
  onClose,
  currentDesignId,
  resume,
  photoDataUrl,
  onSelectTemplate,
}: TemplateGalleryModalProps) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const [useUserContent, setUseUserContent] = useState(true);

  if (!open) return null;

  const previewResume = useUserContent ? resume : SAMPLE_RESUME;

  const filteredTemplates: ResumePresetMeta[] = RESUME_TEMPLATE_LIBRARY.filter((item) => {
    if (filter === "all") return true;
    if (filter === "photo") return item.tags.includes("Photo-Ready");
    return item.category === filter;
  });

  const handlePick = (spec: DesignSpec) => {
    // Keep photo enabled if the user already uploaded a headshot
    const merged: DesignSpec = {
      ...spec,
      photo: {
        ...spec.photo,
        enabled: photoDataUrl ? true : spec.photo.enabled,
      },
    };
    onSelectTemplate(merged);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-3 sm:p-6">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="shrink-0 flex items-start justify-between gap-4 px-6 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <div className="flex items-center gap-2">
              <LayoutGrid className="w-4 h-4 text-zinc-900 dark:text-zinc-100" />
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Choose Resume Design
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2.5 py-0.5 text-[10px] font-medium text-emerald-800 dark:text-emerald-300">
                <ShieldCheck className="w-3 h-3" /> Free for Commercial Use
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              Click any thumbnail below to instantly transform your uploaded resume into that style
              (open-source SIL OFL / Apache 2.0 fonts — free for personal &amp; commercial usage).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white p-1.5 rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filters & Preview Data Toggle */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-6 py-3 bg-zinc-50/80 dark:bg-zinc-950/80 border-b border-zinc-200/80 dark:border-zinc-800">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ["all", `All (${RESUME_TEMPLATE_LIBRARY.length})`],
                ["single", "Single Column"],
                ["two-column", "Two Column"],
                ["banner-timeline", "Banner & Timeline"],
                ["photo", "Photo-Ready"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  filter === key
                    ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                    : "bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:border-zinc-400 dark:hover:border-zinc-500 hover:text-zinc-900 dark:hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={useUserContent}
              onChange={(e) => setUseUserContent(e.target.checked)}
              className="accent-zinc-900 dark:accent-zinc-100 rounded"
            />
            Preview with my resume content
          </label>
        </div>

        {/* Scrollable Live Thumbnail Grid */}
        <div className="flex-1 overflow-y-auto p-6 bg-[#F6F6F7] dark:bg-zinc-950">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTemplates.map((item) => {
              const { spec } = item;
              const isSelected = currentDesignId === spec.id;
              const thumbDesign: DesignSpec = {
                ...spec,
                photo: {
                  ...spec.photo,
                  enabled: Boolean(photoDataUrl && (spec.photo.enabled || filter === "photo")),
                },
              };

              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => handlePick(spec)}
                  className={`group text-left rounded-xl border bg-white dark:bg-zinc-900 overflow-hidden transition-all hover:shadow-lg hover:-translate-y-0.5 flex flex-col ${
                    isSelected
                      ? "border-zinc-900 dark:border-zinc-100 ring-2 ring-zinc-900 dark:ring-zinc-100"
                      : "border-zinc-200 dark:border-zinc-800 hover:border-zinc-400 dark:hover:border-zinc-600"
                  }`}
                >
                  {/* Scaled Live A4 Thumbnail */}
                  <div className="relative w-full bg-zinc-100/80 dark:bg-zinc-950/80 pt-3 px-3 pb-0 flex justify-center overflow-hidden border-b border-zinc-100 dark:border-zinc-800">
                    <div
                      className="relative bg-white shadow-sm ring-1 ring-zinc-200/80 overflow-hidden pointer-events-none"
                      style={{ width: "222px", height: "314px" }}
                    >
                      <div
                        style={{
                          width: "794px",
                          transform: "scale(0.28)",
                          transformOrigin: "top left",
                        }}
                      >
                        <ResumeRenderer
                          resume={previewResume}
                          design={thumbDesign}
                          photoDataUrl={photoDataUrl}
                        />
                      </div>
                    </div>

                    {/* Hover Apply Pill */}
                    <div className="absolute inset-0 bg-zinc-950/0 group-hover:bg-zinc-950/15 transition-colors flex items-center justify-center">
                      <span className="opacity-0 group-hover:opacity-100 transition-opacity rounded-full bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white shadow-md">
                        Apply This Style
                      </span>
                    </div>

                    {isSelected && (
                      <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-medium text-white">
                        <Check className="w-3 h-3" /> Active
                      </span>
                    )}
                  </div>

                  {/* Card Footer */}
                  <div className="p-3.5 space-y-1.5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {spec.name}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className="w-3 h-3 rounded-full border border-zinc-200"
                            style={{ backgroundColor: spec.palette.accent }}
                            title={`Accent ${spec.palette.accent}`}
                          />
                          {spec.palette.headerBackground !== "#FFFFFF" && (
                            <span
                              className="w-3 h-3 rounded-full border border-zinc-200"
                              style={{ backgroundColor: spec.palette.headerBackground }}
                              title={`Header ${spec.palette.headerBackground}`}
                            />
                          )}
                          {spec.palette.sidebarBackground !== "#FFFFFF" && (
                            <span
                              className="w-3 h-3 rounded-full border border-zinc-200"
                              style={{ backgroundColor: spec.palette.sidebarBackground }}
                              title={`Sidebar ${spec.palette.sidebarBackground}`}
                            />
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-2 leading-relaxed">
                        {spec.description}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1 pt-1">
                      {item.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 dark:text-zinc-300"
                        >
                          {tag}
                        </span>
                      ))}
                      <span className="ml-auto text-[10px] text-emerald-700 font-medium">
                        Commercial Free
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
