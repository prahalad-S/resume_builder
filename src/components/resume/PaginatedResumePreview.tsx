"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ResumeRenderer } from "@/components/resume/ResumeRenderer";
import type { ResumeData, SectionId } from "@/lib/schemas/resume";
import { isDarkHex, isTwoColumnLayout, type DesignSpec } from "@/lib/schemas/design";

interface PaginatedResumePreviewProps {
  resume: ResumeData;
  design: DesignSpec;
  photoDataUrl: string | null;
  zoom: number;
  onSelectSection?: (section: SectionId | "basics") => void;
  onMetricsChange?: (metrics: { totalHeightPx: number; pageCount: number }) => void;
}

interface PageSlice {
  startY: number;
  height: number;
  topMargin: number;
}

const PAGE_DIMS = {
  A4: { width: 794, height: 1123 },
  Letter: { width: 816, height: 1056 },
} as const;

const MARGIN_Y = {
  compact: 26,
  balanced: 32,
  airy: 40,
} as const;

/**
 * Computes clean page slices from the live rendered resume DOM, snapping break points
 * above lines/entries/headings so text is never sliced in half across artboards.
 */
function computePageSlices(
  container: HTMLElement,
  pageHeight: number,
  marginY: number
): { slices: PageSlice[]; totalHeight: number } {
  const totalHeight = Math.ceil(container.scrollHeight);
  if (totalHeight <= pageHeight + 4) {
    return {
      slices: [{ startY: 0, height: pageHeight, topMargin: 0 }],
      totalHeight,
    };
  }

  // Collect vertical bounds of atomic blocks (bullets, headings, compact entries, paragraphs)
  const containerRect = container.getBoundingClientRect();
  const blocks: Array<{ top: number; bottom: number; isHeading: boolean }> = [];
  const candidates = container.querySelectorAll(
    ".resume-section-heading, li, p, header, .resume-entry"
  );

  candidates.forEach((node) => {
    const el = node as HTMLElement;
    const rect = el.getBoundingClientRect();
    const top = Math.round(rect.top - containerRect.top);
    const bottom = Math.round(rect.bottom - containerRect.top);
    const height = bottom - top;
    if (height <= 0) return;
    // Skip very tall container entries (> 160px) so individual bullet <li> items inside them break cleanly
    if (el.classList.contains("resume-entry") && height > 160) return;
    blocks.push({
      top,
      bottom,
      isHeading: el.classList.contains("resume-section-heading"),
    });
  });

  const slices: PageSlice[] = [];
  let cursorY = 0;
  const maxPages = 6;

  while (cursorY < totalHeight - 8 && slices.length < maxPages) {
    const isFirst = slices.length === 0;
    const topMargin = isFirst ? 0 : marginY;
    const maxContentHeight = pageHeight - topMargin - marginY;

    if (cursorY + maxContentHeight >= totalHeight - 4) {
      slices.push({
        startY: cursorY,
        height: Math.min(maxContentHeight, totalHeight - cursorY),
        topMargin,
      });
      break;
    }

    let breakY = cursorY + maxContentHeight;

    // Snap breakY upward if any block straddles the boundary
    let adjusted = true;
    let passes = 0;
    while (adjusted && passes < 4) {
      adjusted = false;
      passes++;
      for (const b of blocks) {
        if (b.top > cursorY + 80 && b.top < breakY && b.bottom > breakY) {
          breakY = Math.max(cursorY + 80, b.top - 3);
          adjusted = true;
        }
        // Prevent orphan section headings near the bottom edge of a page
        if (b.isHeading && b.top > cursorY + 80 && breakY - b.top < 46 && b.top < breakY) {
          breakY = Math.max(cursorY + 80, b.top - 4);
          adjusted = true;
        }
      }
    }

    const sliceHeight = Math.max(120, breakY - cursorY);
    slices.push({
      startY: cursorY,
      height: sliceHeight,
      topMargin,
    });
    cursorY = breakY;
  }

  return { slices, totalHeight };
}

export function PaginatedResumePreview({
  resume,
  design,
  photoDataUrl,
  zoom,
  onSelectSection,
  onMetricsChange,
}: PaginatedResumePreviewProps) {
  const measureRef = useRef<HTMLDivElement>(null);
  const dims = PAGE_DIMS[design.pageSize];
  const marginY = MARGIN_Y[design.density];
  const isTwoCol = isTwoColumnLayout(design.layout);
  const sidebarOnRight = design.layout === "two-column-right-sidebar";
  const sidebarIsDark = isDarkHex(design.palette.sidebarBackground);

  const [slices, setSlices] = useState<PageSlice[]>([
    { startY: 0, height: dims.height, topMargin: 0 },
  ]);

  const recalc = () => {
    const el = measureRef.current;
    if (!el) return;
    const { slices: nextSlices, totalHeight } = computePageSlices(el, dims.height, marginY);
    setSlices(nextSlices);
    onMetricsChange?.({
      totalHeightPx: totalHeight,
      pageCount: nextSlices.length,
    });
  };

  useLayoutEffect(() => {
    recalc();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resume, design, photoDataUrl]);

  useEffect(() => {
    const el = measureRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      recalc();
    });
    observer.observe(el);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design.pageSize, design.density]);

  const scaledWidth = Math.round(dims.width * zoom);
  const scaledHeight = Math.round(dims.height * zoom);

  return (
    <div className="relative">
      {/* Hidden offscreen full-height measurement copy (unscaled, exact physical width) */}
      <div
        aria-hidden="true"
        ref={measureRef}
        style={{
          position: "fixed",
          left: "-99999px",
          top: 0,
          width: `${dims.width}px`,
          visibility: "hidden",
          pointerEvents: "none",
          zIndex: -1,
        }}
      >
        <ResumeRenderer
          resume={resume}
          design={design}
          photoDataUrl={photoDataUrl}
          forPrint
        />
      </div>

      {/* True Multi-Page Artboard Stack */}
      <div className="flex flex-col items-center gap-7">
        {slices.map((slice, pageIdx) => (
          <div key={pageIdx} className="flex flex-col gap-2">
            {/* Artboard Page Header */}
            <div className="flex items-center justify-between px-0.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              <span>
                Page {pageIdx + 1} of {slices.length}
              </span>
              <span className="text-[10px] text-zinc-400 dark:text-zinc-500">
                {design.pageSize} Artboard
              </span>
            </div>

            {/* Scaled Artboard Frame */}
            <div
              style={{
                width: `${scaledWidth}px`,
                height: `${scaledHeight}px`,
              }}
            >
              <div
                className="relative overflow-hidden shadow-[0_14px_42px_-14px_rgba(0,0,0,0.2)] dark:shadow-[0_18px_50px_-14px_rgba(0,0,0,0.7)] ring-1 ring-zinc-300/80 dark:ring-zinc-700/80"
                style={{
                  width: `${dims.width}px`,
                  height: `${dims.height}px`,
                  backgroundColor: design.palette.background,
                  transform: `scale(${zoom})`,
                  transformOrigin: "top left",
                }}
              >
                {/* Continuous Full-Height Sidebar Backdrop on Every Artboard (mirrors PDF export) */}
                {isTwoCol && (
                  <div
                    style={{
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      left: sidebarOnRight ? undefined : 0,
                      right: sidebarOnRight ? 0 : undefined,
                      width: `${design.sidebarWidthPercent}%`,
                      backgroundColor: design.palette.sidebarBackground,
                      borderRight:
                        !sidebarOnRight && !sidebarIsDark
                          ? `1px solid ${design.palette.divider}`
                          : undefined,
                      borderLeft:
                        sidebarOnRight && !sidebarIsDark
                          ? `1px solid ${design.palette.divider}`
                          : undefined,
                      pointerEvents: "none",
                      zIndex: 0,
                    }}
                  />
                )}

                {/* Clipped Viewport Window for This Page's Exact Slice */}
                <div
                  style={{
                    position: "absolute",
                    left: 0,
                    right: 0,
                    top: `${slice.topMargin}px`,
                    height: `${slice.height}px`,
                    overflow: "hidden",
                    zIndex: 1,
                  }}
                >
                  <div
                    style={{
                      transform: `translateY(-${slice.startY}px)`,
                    }}
                  >
                    <ResumeRenderer
                      resume={resume}
                      design={design}
                      photoDataUrl={photoDataUrl}
                      forPrint={slices.length > 1}
                      onSelectSection={onSelectSection}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
