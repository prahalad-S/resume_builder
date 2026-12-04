"use client";

import {
  isDarkHex,
  normalizeDesignSpec,
  type DesignSpec,
} from "@/lib/schemas/design";
import { DEFAULT_DESIGN } from "@/lib/presets";

interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface ExtractedColorPreview {
  background: string;
  sidebarBackground: string;
  headerBackground: string;
  accent: string;
  textPrimary: string;
  swatches: string[];
}

function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function colorDistance(a: RGB, b: RGB): number {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

function rgbToHsl({ r, g, b }: RGB): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return { h: h * 60, s, l };
}

function sampleDominantBg(
  data: Uint8ClampedArray,
  width: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): RGB {
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const key = `${r >> 3},${g >> 3},${b >> 3}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.count++;
        existing.r += r;
        existing.g += g;
        existing.b += b;
      } else {
        buckets.set(key, { count: 1, r, g, b });
      }
    }
  }
  let best = { count: 0, r: 255, g: 255, b: 255 };
  for (const val of buckets.values()) {
    if (val.count > best.count) best = val;
  }
  if (best.count === 0) return { r: 255, g: 255, b: 255 };
  return {
    r: best.r / best.count,
    g: best.g / best.count,
    b: best.b / best.count,
  };
}

/**
 * Extracts ranked accent color candidates from the entire image (including muted minimalist colors,
 * colored section headings, dividers, and colored sidebars/banners).
 */
function sampleAccentPalette(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  pageBg: RGB
): string[] {
  const buckets = new Map<
    string,
    { score: number; r: number; g: number; b: number; count: number; avgSat: number }
  >();

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const rgb = { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
      if (colorDistance(rgb, pageBg) < 18) continue;

      const { s, l } = rgbToHsl(rgb);
      // Accept muted designer tones down to s >= 0.10 while rejecting near-white & near-black
      if (s < 0.1 || l < 0.08 || l > 0.82) continue;

      const key = `${rgb.r >> 4},${rgb.g >> 4},${rgb.b >> 4}`;
      // Prefer crisp medium-dark saturated accents ideal for headings/rules/banners
      const idealLightness = 1 - Math.abs(l - 0.38) * 1.1;
      const weight = (s * 2.2 + 0.15) * Math.max(0.2, idealLightness);
      const existing = buckets.get(key);
      if (existing) {
        existing.score += weight;
        existing.r += rgb.r;
        existing.g += rgb.g;
        existing.b += rgb.b;
        existing.count++;
        existing.avgSat += s;
      } else {
        buckets.set(key, { score: weight, r: rgb.r, g: rgb.g, b: rgb.b, count: 1, avgSat: s });
      }
    }
  }

  const ranked = Array.from(buckets.values())
    .filter((b) => b.count >= 4)
    .map((b) => ({
      rgb: { r: b.r / b.count, g: b.g / b.count, b: b.b / b.count },
      score: b.score,
    }))
    .sort((a, b) => b.score - a.score);

  // Deduplicate visually similar colors (min distance 34)
  const distinct: RGB[] = [];
  for (const cand of ranked) {
    if (distinct.every((prev) => colorDistance(prev, cand.rgb) > 34)) {
      distinct.push(cand.rgb);
    }
    if (distinct.length >= 5) break;
  }

  return distinct.map(rgbToHex);
}

/**
 * Samples the primary body ink color (darkest prominent text pixels in the main content area).
 */
function samplePrimaryInk(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  pageBg: RGB
): string {
  const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
  const x0 = Math.round(width * 0.34);
  const x1 = Math.round(width * 0.92);
  const y0 = Math.round(height * 0.24);
  const y1 = Math.round(height * 0.9);

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const idx = (y * width + x) * 4;
      const rgb = { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
      if (colorDistance(rgb, pageBg) < 70) continue;
      const { l } = rgbToHsl(rgb);
      if (l > 0.36) continue;
      const key = `${rgb.r >> 4},${rgb.g >> 4},${rgb.b >> 4}`;
      const existing = buckets.get(key);
      if (existing) {
        existing.count++;
        existing.r += rgb.r;
        existing.g += rgb.g;
        existing.b += rgb.b;
      } else {
        buckets.set(key, { count: 1, r: rgb.r, g: rgb.g, b: rgb.b });
      }
    }
  }

  let best = { count: 0, r: 17, g: 24, b: 39 };
  for (const b of buckets.values()) {
    if (b.count > best.count) best = b;
  }
  if (best.count < 10) return "#111827";
  return rgbToHex({
    r: best.r / best.count,
    g: best.g / best.count,
    b: best.b / best.count,
  });
}

function measureRegionInk(
  data: Uint8ClampedArray,
  width: number,
  bg: RGB,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): { inkRatio: number; centerXRatio: number; colorVariance: number } {
  let inkPixels = 0;
  let totalPixels = 0;
  let sumX = 0;
  let satPixels = 0;

  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      totalPixels++;
      const idx = (y * width + x) * 4;
      const rgb = { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
      if (colorDistance(rgb, bg) > 34) {
        inkPixels++;
        sumX += x - x0;
      }
      const { s, l } = rgbToHsl(rgb);
      if (s > 0.18 && l > 0.15 && l < 0.85) satPixels++;
    }
  }

  const regionWidth = Math.max(1, x1 - x0);
  return {
    inkRatio: totalPixels > 0 ? inkPixels / totalPixels : 0,
    centerXRatio: inkPixels > 0 ? sumX / inkPixels / regionWidth : 0.5,
    colorVariance: totalPixels > 0 ? satPixels / totalPixels : 0,
  };
}

function detectVerticalGutter(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  bg: RGB
): { side: "left" | "right"; splitPercent: number; isDateColumn: boolean } | null {
  const yStart = Math.round(height * 0.24);
  const yEnd = Math.round(height * 0.88);
  const bandHeight = Math.max(1, yEnd - yStart);

  const colInk = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    let count = 0;
    for (let y = yStart; y < yEnd; y++) {
      const idx = (y * width + x) * 4;
      const rgb = { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
      if (colorDistance(rgb, bg) > 32) count++;
    }
    colInk[x] = count / bandHeight;
  }

  const findBestGutter = (xMinPct: number, xMaxPct: number) => {
    const startX = Math.round(width * xMinPct);
    const endX = Math.round(width * xMaxPct);
    let bestX = -1;
    let lowestInk = 1;

    for (let x = startX; x <= endX - 4; x++) {
      const avg = (colInk[x] + colInk[x + 1] + colInk[x + 2] + colInk[x + 3]) / 4;
      if (avg < 0.025 && avg < lowestInk) {
        lowestInk = avg;
        bestX = x + 2;
      }
    }
    return bestX;
  };

  const leftGutterX = findBestGutter(0.18, 0.44);
  if (leftGutterX !== -1) {
    const leftInk = measureRegionInk(
      data,
      width,
      bg,
      Math.round(width * 0.05),
      yStart,
      leftGutterX - 2,
      yEnd
    );
    const rightInk = measureRegionInk(
      data,
      width,
      bg,
      leftGutterX + 2,
      yStart,
      Math.round(width * 0.95),
      yEnd
    );
    if (leftInk.inkRatio > 0.035 && rightInk.inkRatio > 0.07) {
      const splitPercent = Math.round((leftGutterX / width) * 100);
      const isDateColumn = splitPercent <= 26 && leftInk.inkRatio < 0.09;
      return {
        side: "left",
        splitPercent: Math.min(38, Math.max(26, splitPercent)),
        isDateColumn,
      };
    }
  }

  const rightGutterX = findBestGutter(0.58, 0.78);
  if (rightGutterX !== -1) {
    const leftInk = measureRegionInk(
      data,
      width,
      bg,
      Math.round(width * 0.05),
      yStart,
      rightGutterX - 2,
      yEnd
    );
    const rightInk = measureRegionInk(
      data,
      width,
      bg,
      rightGutterX + 2,
      yStart,
      Math.round(width * 0.95),
      yEnd
    );
    if (leftInk.inkRatio > 0.07 && rightInk.inkRatio > 0.04) {
      const sidebarPct = Math.round(((width - rightGutterX) / width) * 100);
      return {
        side: "right",
        splitPercent: Math.min(38, Math.max(26, sidebarPct)),
        isDateColumn: false,
      };
    }
  }

  return null;
}

function blendHex(hexA: string, hexB: string, ratio = 0.22): string {
  const parse = (h: string) => {
    const c = h.replace(/^#/, "");
    return {
      r: parseInt(c.slice(0, 2), 16),
      g: parseInt(c.slice(2, 4), 16),
      b: parseInt(c.slice(4, 6), 16),
    };
  };
  const a = parse(hexA);
  const b = parse(hexB);
  return rgbToHex({
    r: a.r * (1 - ratio) + b.r * ratio,
    g: a.g * (1 - ratio) + b.g * ratio,
    b: a.b * (1 - ratio) + b.b * ratio,
  });
}

async function analyzeImagePixels(imageDataUrl: string) {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.crossOrigin = "anonymous";
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Could not decode reference image locally."));
    el.src = imageDataUrl;
  });

  const width = 260;
  const height = Math.max(
    280,
    Math.min(420, Math.round((img.height / Math.max(1, img.width)) * width))
  );
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  ctx.drawImage(img, 0, 0, width, height);
  const { data } = ctx.getImageData(0, 0, width, height);

  const topBandBg = sampleDominantBg(
    data,
    width,
    Math.round(width * 0.08),
    4,
    Math.round(width * 0.92),
    Math.round(height * 0.15)
  );
  const leftStripBg = sampleDominantBg(
    data,
    width,
    4,
    Math.round(height * 0.22),
    Math.round(width * 0.28),
    Math.round(height * 0.92)
  );
  const centerBodyBg = sampleDominantBg(
    data,
    width,
    Math.round(width * 0.36),
    Math.round(height * 0.22),
    Math.round(width * 0.66),
    Math.round(height * 0.92)
  );
  const rightStripBg = sampleDominantBg(
    data,
    width,
    Math.round(width * 0.72),
    Math.round(height * 0.22),
    width - 4,
    Math.round(height * 0.92)
  );

  // Sensitive thresholds so even soft pastel/cream/light-gray sidebars & banners are captured!
  const hasShadedLeftSidebar = colorDistance(leftStripBg, centerBodyBg) > 8;
  const hasShadedRightSidebar =
    !hasShadedLeftSidebar && colorDistance(rightStripBg, centerBodyBg) > 8;
  const hasTopBanner = colorDistance(topBandBg, centerBodyBg) > 10;

  const pageBgHex =
    colorDistance(centerBodyBg, { r: 255, g: 255, b: 255 }) < 10
      ? "#FFFFFF"
      : rgbToHex(centerBodyBg);

  const accentCandidates = sampleAccentPalette(data, width, height, centerBodyBg);
  const primaryInkHex = samplePrimaryInk(data, width, height, centerBodyBg);

  const sidebarHex = hasShadedRightSidebar
    ? rgbToHex(rightStripBg)
    : hasShadedLeftSidebar
    ? rgbToHex(leftStripBg)
    : blendHex(pageBgHex, accentCandidates[0] || "#64748B", 0.07);

  const headerHex = hasTopBanner ? rgbToHex(topBandBg) : pageBgHex;

  // Pick the strongest accent color (preferring saturated candidate, else colored banner/sidebar)
  const accentHex =
    accentCandidates[0] ||
    (hasTopBanner && colorDistance(topBandBg, centerBodyBg) > 20
      ? headerHex
      : hasShadedLeftSidebar && colorDistance(leftStripBg, centerBodyBg) > 20
      ? sidebarHex
      : "#18181B");

  const dividerHex = blendHex(pageBgHex, accentHex, 0.2);

  return {
    data,
    width,
    height,
    topBandBg,
    leftStripBg,
    centerBodyBg,
    rightStripBg,
    hasShadedLeftSidebar,
    hasShadedRightSidebar,
    hasTopBanner,
    pageBgHex,
    sidebarHex,
    headerHex,
    accentHex,
    primaryInkHex,
    dividerHex,
    accentCandidates,
  };
}

/**
 * Quick preview helper so the Reference Upload modal can immediately show extracted color swatches.
 */
export async function previewReferenceColors(
  imageDataUrl: string
): Promise<ExtractedColorPreview> {
  const a = await analyzeImagePixels(imageDataUrl);
  const swatches = Array.from(
    new Set([a.accentHex, a.sidebarHex, a.headerHex, ...a.accentCandidates, a.primaryInkHex])
  ).slice(0, 6);

  return {
    background: a.pageBgHex,
    sidebarBackground: a.sidebarHex,
    headerBackground: a.headerHex,
    accent: a.accentHex,
    textPrimary: a.primaryInkHex,
    swatches,
  };
}

/**
 * Detects a left-margin icon/timeline rail (like rotated diamond section icons + timeline nodes)
 * paired with a left date column in single-column resumes.
 */
function detectLeftTimelinePattern(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  bg: RGB
): { hasBadges: boolean; hasDateColumn: boolean } {
  const yStart = Math.round(height * 0.24);
  const yEnd = Math.round(height * 0.9);

  // Check for high-density dark/accent badge clusters in x = 3%..11%
  const badgeX0 = Math.round(width * 0.03);
  const badgeX1 = Math.round(width * 0.11);
  let badgeRowClusters = 0;
  let inCluster = false;
  let clusterHeight = 0;

  for (let y = yStart; y < yEnd; y++) {
    let darkCount = 0;
    for (let x = badgeX0; x < badgeX1; x++) {
      const idx = (y * width + x) * 4;
      const rgb = { r: data[idx], g: data[idx + 1], b: data[idx + 2] };
      if (colorDistance(rgb, bg) > 65) darkCount++;
    }
    if (darkCount >= 3) {
      if (!inCluster) {
        inCluster = true;
        clusterHeight = 1;
      } else {
        clusterHeight++;
      }
    } else if (inCluster) {
      if (clusterHeight >= 3 && clusterHeight <= 24) {
        badgeRowClusters++;
      }
      inCluster = false;
      clusterHeight = 0;
    }
  }

  // Check if x = 11%..24% has light date-column text separated from denser body text in x = 26%..90%
  const dateBand = measureRegionInk(
    data,
    width,
    bg,
    Math.round(width * 0.11),
    yStart,
    Math.round(width * 0.24),
    yEnd
  );
  const bodyBand = measureRegionInk(
    data,
    width,
    bg,
    Math.round(width * 0.26),
    yStart,
    Math.round(width * 0.92),
    yEnd
  );

  return {
    hasBadges: badgeRowClusters >= 3,
    hasDateColumn:
      dateBand.inkRatio > 0.015 &&
      dateBand.inkRatio < 0.14 &&
      bodyBand.inkRatio > dateBand.inkRatio * 1.15,
  };
}

/**
 * 100% offline, browser-side visual analyzer that extracts layout archetype + full color palette
 * from any reference image/screenshot.
 */
export async function extractDesignFromImageLocally(
  imageDataUrl: string,
  accentOverrideHex?: string | null
): Promise<DesignSpec> {
  const a = await analyzeImagePixels(imageDataUrl);
  const {
    data,
    width,
    height,
    topBandBg,
    leftStripBg,
    centerBodyBg,
    hasShadedLeftSidebar,
    hasShadedRightSidebar,
    hasTopBanner,
    pageBgHex,
    sidebarHex,
    headerHex,
    primaryInkHex,
  } = a;

  const accentHex = accentOverrideHex || a.accentHex;
  const dividerHex = blendHex(pageBgHex, accentHex, 0.22);

  // Check if top banner spans edge-to-edge (full-bleed)
  const leftEdgeTop = sampleDominantBg(data, width, 2, 4, Math.round(width * 0.08), Math.round(height * 0.14));
  const rightEdgeTop = sampleDominantBg(data, width, Math.round(width * 0.92), 4, width - 2, Math.round(height * 0.14));
  const isFullBleedTop =
    hasTopBanner &&
    colorDistance(leftEdgeTop, topBandBg) < 25 &&
    colorDistance(rightEdgeTop, topBandBg) < 25;

  const gutter =
    !hasShadedLeftSidebar && !hasShadedRightSidebar
      ? detectVerticalGutter(data, width, height, centerBodyBg)
      : null;

  const timelinePattern =
    !hasShadedLeftSidebar && !hasShadedRightSidebar
      ? detectLeftTimelinePattern(data, width, height, centerBodyBg)
      : { hasBadges: false, hasDateColumn: false };

  const hasLeftSidebar =
    hasShadedLeftSidebar ||
    (!timelinePattern.hasBadges && gutter?.side === "left" && !gutter.isDateColumn);
  const hasRightSidebar = hasShadedRightSidebar || (!timelinePattern.hasBadges && gutter?.side === "right");
  const isSwissDateCol =
    !hasLeftSidebar &&
    !hasRightSidebar &&
    (Boolean(gutter?.isDateColumn) || (timelinePattern.hasBadges && timelinePattern.hasDateColumn));

  let layout: DesignSpec["layout"] = "single-column";
  let headerStyle: DesignSpec["header"]["style"] = "bottom-border";
  const sidebarWidthPercent = gutter?.splitPercent ?? 32;

  if (hasTopBanner && hasLeftSidebar && colorDistance(topBandBg, leftStripBg) > 10) {
    layout = "banner-two-column-left";
    headerStyle = "full-bleed-banner";
  } else if (hasLeftSidebar) {
    layout = "two-column-left-sidebar";
    headerStyle = "clean";
  } else if (hasRightSidebar) {
    layout = "two-column-right-sidebar";
    headerStyle = "clean";
  } else if (isSwissDateCol) {
    layout = "swiss-date-column";
    headerStyle = isFullBleedTop ? "full-bleed-banner" : hasTopBanner ? "tinted-band" : "bottom-border";
  } else if (hasTopBanner) {
    layout = "single-column";
    headerStyle = isFullBleedTop ? "full-bleed-banner" : "tinted-band";
  }

  const headerInk = measureRegionInk(
    data,
    width,
    hasTopBanner ? topBandBg : centerBodyBg,
    Math.round(width * 0.06),
    Math.round(height * 0.02),
    Math.round(width * 0.94),
    Math.round(height * 0.16)
  );
  const bodyInk = measureRegionInk(
    data,
    width,
    centerBodyBg,
    Math.round(width * 0.08),
    Math.round(height * 0.22),
    Math.round(width * 0.92),
    Math.round(height * 0.92)
  );

  const headerAlignment: DesignSpec["header"]["alignment"] =
    !hasLeftSidebar &&
    !hasRightSidebar &&
    !hasTopBanner &&
    headerInk.centerXRatio > 0.43 &&
    headerInk.centerXRatio < 0.57
      ? "center"
      : "left";

  const topLeftBox = measureRegionInk(
    data,
    width,
    hasTopBanner ? topBandBg : leftStripBg,
    8,
    8,
    Math.round(width * 0.28),
    Math.round(height * 0.2)
  );
  const topRightBox = measureRegionInk(
    data,
    width,
    topBandBg,
    Math.round(width * 0.72),
    8,
    width - 8,
    Math.round(height * 0.2)
  );
  const photoDetected = topLeftBox.colorVariance > 0.14 || topRightBox.colorVariance > 0.14;
  const photoPlacement: DesignSpec["photo"]["placement"] =
    hasLeftSidebar && layout !== "banner-two-column-left"
      ? "sidebar-top"
      : topRightBox.colorVariance > topLeftBox.colorVariance
      ? "header-right"
      : "header-left";

  const density: DesignSpec["density"] =
    bodyInk.inkRatio > 0.22 ? "compact" : bodyInk.inkRatio < 0.11 ? "airy" : "balanced";

  const useDiamondTimeline = !hasLeftSidebar && !hasRightSidebar && timelinePattern.hasBadges;
  const sidebarIsDark = (hasShadedLeftSidebar || hasShadedRightSidebar) && isDarkHex(sidebarHex);
  const traits: string[] = [];
  if (useDiamondTimeline && isFullBleedTop)
    traits.push(`full-bleed banner (${headerHex}) + diamond icon timeline + left dates`);
  else if (layout === "banner-two-column-left")
    traits.push(`banner (${headerHex}) + 2-column body`);
  else if (hasLeftSidebar)
    traits.push(`${sidebarIsDark ? "dark" : "tinted"} left sidebar (${sidebarHex})`);
  else if (hasRightSidebar)
    traits.push(`${sidebarIsDark ? "dark" : "tinted"} right sidebar (${sidebarHex})`);
  else if (isSwissDateCol) traits.push("Swiss left date-column grid");
  else if (isFullBleedTop) traits.push(`full-bleed top banner (${headerHex})`);
  else if (hasTopBanner) traits.push(`colored header band (${headerHex})`);
  else traits.push(`${headerAlignment}-aligned single column`);
  traits.push(`accent ${accentHex}`);
  if (pageBgHex !== "#FFFFFF") traits.push(`page tint ${pageBgHex}`);

  return normalizeDesignSpec(
    {
      id: "local-reference",
      name: useDiamondTimeline
        ? "Reference Diamond Timeline"
        : sidebarIsDark
        ? "Reference Dark Sidebar"
        : layout === "banner-two-column-left"
        ? "Reference Banner + 2-Col"
        : hasLeftSidebar || hasRightSidebar
        ? "Reference Two-Column"
        : isSwissDateCol
        ? "Reference Swiss Grid"
        : hasTopBanner
        ? "Reference Full-Bleed Banner"
        : "Reference Minimal",
      description: "Extracted locally from your uploaded reference image.",
      layout,
      sidebarWidthPercent,
      density,
      palette: {
        background: pageBgHex,
        sidebarBackground: sidebarHex,
        textPrimary: primaryInkHex,
        textMuted: blendHex(primaryInkHex, pageBgHex, 0.35),
        accent: accentHex,
        divider: dividerHex,
        headerBackground: headerHex,
        headerText: isDarkHex(headerHex) ? "#FFFFFF" : primaryInkHex,
      },
      typography: {
        headingFont: "inter",
        bodyFont: "inter",
        nameSizePt: isFullBleedTop ? 26 : 24,
        bodySizePt: 9.5,
        sectionTitleUppercase: !useDiamondTimeline,
        sectionTitleTracking: useDiamondTimeline ? "tight" : "wide",
      },
      header: {
        alignment: headerAlignment,
        style: headerStyle,
        contactStyle:
          isFullBleedTop && !hasLeftSidebar && !hasRightSidebar
            ? "labeled-stacked"
            : hasLeftSidebar || hasRightSidebar
            ? "stacked"
            : "inline-dots",
        showContactIcons: hasLeftSidebar || hasRightSidebar,
      },
      photo: {
        enabled: photoDetected,
        shape: "circle",
        placement: photoPlacement,
        sizePx: 82,
        border: sidebarIsDark,
      },
      decorations: {
        sectionDivider: useDiamondTimeline
          ? "none"
          : hasLeftSidebar || hasRightSidebar
          ? "accent-bar"
          : "thin-line",
        sectionIconStyle: useDiamondTimeline ? "diamond" : "none",
        skillStyle: useDiamondTimeline
          ? "bullet-list"
          : hasLeftSidebar || hasRightSidebar
          ? "pills"
          : "inline-comma",
        bulletStyle: "disc",
        entryStyle: useDiamondTimeline
          ? "timeline-diamonds"
          : isSwissDateCol
          ? "timeline-dots"
          : "clean",
        datePlacement: isSwissDateCol ? "left-column" : "right",
        hideSummaryTitle: useDiamondTimeline || isFullBleedTop,
        subtitleItalic: useDiamondTimeline,
      },
      extractedNotes: `Matched from reference image: ${traits.join(", ")}.`,
    },
    DEFAULT_DESIGN
  );
}
