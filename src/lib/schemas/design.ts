import { z } from "zod";
import { SectionIdSchema } from "./resume";

export const FontIdSchema = z.enum([
  "inter",
  "plus-jakarta-sans",
  "dm-sans",
  "ibm-plex-sans",
  "lato",
  "playfair-display",
  "merriweather",
  "source-serif-4",
]);

export type FontId = z.infer<typeof FontIdSchema>;

export interface FontMeta {
  id: FontId;
  label: string;
  category: "sans" | "serif";
  cssFamily: string;
  wordFamily: string;
  googleQuery: string;
}

export const FONT_CATALOG: Record<FontId, FontMeta> = {
  inter: {
    id: "inter",
    label: "Inter",
    category: "sans",
    cssFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
    wordFamily: "Calibri",
    googleQuery: "Inter:wght@400;500;600;700",
  },
  "plus-jakarta-sans": {
    id: "plus-jakarta-sans",
    label: "Plus Jakarta Sans",
    category: "sans",
    cssFamily: "'Plus Jakarta Sans', -apple-system, sans-serif",
    wordFamily: "Segoe UI",
    googleQuery: "Plus+Jakarta+Sans:wght@400;500;600;700",
  },
  "dm-sans": {
    id: "dm-sans",
    label: "DM Sans",
    category: "sans",
    cssFamily: "'DM Sans', -apple-system, sans-serif",
    wordFamily: "Arial",
    googleQuery: "DM+Sans:wght@400;500;600;700",
  },
  "ibm-plex-sans": {
    id: "ibm-plex-sans",
    label: "IBM Plex Sans",
    category: "sans",
    cssFamily: "'IBM Plex Sans', -apple-system, sans-serif",
    wordFamily: "Calibri",
    googleQuery: "IBM+Plex+Sans:wght@400;500;600;700",
  },
  lato: {
    id: "lato",
    label: "Lato",
    category: "sans",
    cssFamily: "'Lato', -apple-system, sans-serif",
    wordFamily: "Calibri",
    googleQuery: "Lato:wght@400;700",
  },
  "playfair-display": {
    id: "playfair-display",
    label: "Playfair Display",
    category: "serif",
    cssFamily: "'Playfair Display', Georgia, serif",
    wordFamily: "Georgia",
    googleQuery: "Playfair+Display:wght@500;600;700",
  },
  merriweather: {
    id: "merriweather",
    label: "Merriweather",
    category: "serif",
    cssFamily: "'Merriweather', Georgia, serif",
    wordFamily: "Georgia",
    googleQuery: "Merriweather:wght@400;700",
  },
  "source-serif-4": {
    id: "source-serif-4",
    label: "Source Serif 4",
    category: "serif",
    cssFamily: "'Source Serif 4', Georgia, serif",
    wordFamily: "Georgia",
    googleQuery: "Source+Serif+4:wght@400;600;700",
  },
};

export const GOOGLE_FONTS_HREF = `https://fonts.googleapis.com/css2?${Object.values(FONT_CATALOG)
  .map((f) => `family=${f.googleQuery}`)
  .join("&")}&display=swap`;

const HexColorSchema = z
  .string()
  .regex(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Must be a valid hex color");

export const LayoutArchetypeSchema = z.enum([
  "single-column",
  "split-header-single",
  "swiss-date-column",
  "two-column-left-sidebar",
  "two-column-right-sidebar",
  "banner-two-column-left",
]);

export type LayoutArchetype = z.infer<typeof LayoutArchetypeSchema>;

export function isTwoColumnLayout(layout: LayoutArchetype): boolean {
  return (
    layout === "two-column-left-sidebar" ||
    layout === "two-column-right-sidebar" ||
    layout === "banner-two-column-left"
  );
}

/**
 * Computes relative luminance (0 = black, 1 = white) for WCAG contrast checks.
 */
export function getHexLuminance(hex: string): number {
  let clean = hex.replace(/^#/, "");
  if (clean.length === 3) {
    clean = clean
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

export function isDarkHex(hex: string): boolean {
  return getHexLuminance(hex) < 0.36;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = getHexLuminance(hexA);
  const l2 = getHexLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function ensureReadableText(bgHex: string, textHex: string, muted = false): string {
  const minRatio = muted ? 3.2 : 4.5;
  if (getContrastRatio(bgHex, textHex) >= minRatio) return textHex;
  if (isDarkHex(bgHex)) {
    return muted ? "#CBD5E1" : "#F8FAFC";
  }
  return muted ? "#52525B" : "#111827";
}

export const DesignSpecSchema = z.object({
  id: z.string().default("custom"),
  name: z.string().default("Minimalist Custom"),
  description: z.string().default(""),
  layout: LayoutArchetypeSchema.default("single-column"),
  sidebarWidthPercent: z.number().min(24).max(40).default(32),
  pageSize: z.enum(["A4", "Letter"]).default("A4"),
  density: z.enum(["compact", "balanced", "airy"]).default("balanced"),
  palette: z.object({
    background: HexColorSchema.default("#FFFFFF"),
    sidebarBackground: HexColorSchema.default("#F7F7F8"),
    sidebarTextPrimary: HexColorSchema.default("#111827"),
    sidebarTextMuted: HexColorSchema.default("#52525B"),
    sidebarAccent: HexColorSchema.default("#18181B"),
    textPrimary: HexColorSchema.default("#111827"),
    textMuted: HexColorSchema.default("#52525B"),
    accent: HexColorSchema.default("#18181B"),
    divider: HexColorSchema.default("#E4E4E7"),
    headerBackground: HexColorSchema.default("#FFFFFF"),
    headerText: HexColorSchema.default("#111827"),
  }),
  typography: z.object({
    headingFont: FontIdSchema.default("inter"),
    bodyFont: FontIdSchema.default("inter"),
    nameSizePt: z.number().min(18).max(32).default(24),
    bodySizePt: z.number().min(8.5).max(11.5).default(9.8),
    sectionTitleUppercase: z.boolean().default(true),
    sectionTitleTracking: z.enum(["tight", "normal", "wide"]).default("wide"),
  }),
  header: z.object({
    alignment: z.enum(["left", "center", "split"]).default("left"),
    style: z
      .enum(["clean", "bottom-border", "tinted-band", "full-bleed-banner", "accent-left"])
      .default("bottom-border"),
    contactStyle: z
      .enum(["inline-dots", "inline-pipes", "stacked", "labeled-stacked"])
      .default("inline-dots"),
    showContactIcons: z.boolean().default(false),
  }),
  photo: z.object({
    enabled: z.boolean().default(false),
    shape: z.enum(["circle", "rounded", "square"]).default("circle"),
    placement: z.enum(["header-left", "header-right", "sidebar-top"]).default("header-right"),
    sizePx: z.number().min(56).max(116).default(80),
    border: z.boolean().default(false),
  }),
  decorations: z.object({
    sectionDivider: z.enum(["thin-line", "accent-bar", "none", "left-accent"]).default("thin-line"),
    sectionIconStyle: z.enum(["none", "diamond", "circle", "square"]).default("none"),
    skillStyle: z
      .enum(["pills", "accent-pills", "inline-comma", "clean-list", "two-col-list", "bullet-list"])
      .default("inline-comma"),
    bulletStyle: z.enum(["disc", "dash", "none"]).default("disc"),
    entryStyle: z
      .enum(["clean", "timeline-dots", "timeline-diamonds", "left-rule"])
      .default("clean"),
    datePlacement: z.enum(["right", "below-title", "left-column"]).default("right"),
    hideSummaryTitle: z.boolean().default(false),
    subtitleItalic: z.boolean().default(false),
  }),
  sections: z.object({
    main: z
      .array(SectionIdSchema)
      .default([
        "summary",
        "experience",
        "projects",
        "education",
        "skills",
        "certifications",
        "languages",
        "custom",
      ]),
    sidebar: z.array(SectionIdSchema).default([]),
    hidden: z.array(SectionIdSchema).default([]),
  }),
  extractedNotes: z.string().optional(),
});

export type DesignSpec = z.infer<typeof DesignSpecSchema>;

function safeHex(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(trimmed)) return trimmed.toUpperCase();
  return fallback;
}

function clamp(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === "number" ? val : Number(val);
  if (Number.isNaN(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function safeFont(val: unknown, fallback: FontId): FontId {
  if (typeof val !== "string") return fallback;
  const normalized = val.toLowerCase().trim().replace(/\s+/g, "-");
  if (normalized in FONT_CATALOG) return normalized as FontId;
  if (normalized.includes("serif") || normalized.includes("georgia") || normalized.includes("times")) {
    return "source-serif-4";
  }
  if (normalized.includes("playfair")) return "playfair-display";
  if (normalized.includes("merriweather")) return "merriweather";
  if (normalized.includes("jakarta")) return "plus-jakarta-sans";
  if (normalized.includes("ibm") || normalized.includes("plex")) return "ibm-plex-sans";
  if (normalized.includes("lato")) return "lato";
  if (normalized.includes("dm")) return "dm-sans";
  return fallback;
}

const ALL_SECTIONS = [
  "summary",
  "experience",
  "projects",
  "education",
  "skills",
  "certifications",
  "languages",
  "custom",
] as const;

const VALID_LAYOUTS: readonly LayoutArchetype[] = [
  "single-column",
  "split-header-single",
  "swiss-date-column",
  "two-column-left-sidebar",
  "two-column-right-sidebar",
  "banner-two-column-left",
];

export function normalizeDesignSpec(raw: unknown, fallback: DesignSpec): DesignSpec {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const paletteRaw = (input.palette && typeof input.palette === "object" ? input.palette : {}) as Record<string, unknown>;
  const typoRaw = (input.typography && typeof input.typography === "object" ? input.typography : {}) as Record<string, unknown>;
  const headerRaw = (input.header && typeof input.header === "object" ? input.header : {}) as Record<string, unknown>;
  const photoRaw = (input.photo && typeof input.photo === "object" ? input.photo : {}) as Record<string, unknown>;
  const decoRaw = (input.decorations && typeof input.decorations === "object" ? input.decorations : {}) as Record<string, unknown>;
  const secRaw = (input.sections && typeof input.sections === "object" ? input.sections : {}) as Record<string, unknown>;

  const layout = (
    VALID_LAYOUTS.includes(String(input.layout) as LayoutArchetype)
      ? String(input.layout)
      : fallback.layout
  ) as LayoutArchetype;

  const isTwoCol = isTwoColumnLayout(layout);

  const filterSections = (arr: unknown) =>
    Array.isArray(arr)
      ? arr.filter((s): s is (typeof ALL_SECTIONS)[number] =>
          (ALL_SECTIONS as readonly string[]).includes(String(s))
        )
      : [];

  let mainSections = filterSections(secRaw.main);
  let sidebarSections = isTwoCol ? filterSections(secRaw.sidebar) : [];
  const hiddenSections = filterSections(secRaw.hidden);

  if (mainSections.length === 0 && sidebarSections.length === 0) {
    if (isTwoCol) {
      sidebarSections = ["skills", "education", "languages", "certifications"];
      mainSections = ["summary", "experience", "projects", "custom"];
    } else {
      mainSections = [...ALL_SECTIONS];
    }
  } else {
    const seen = new Set<string>();
    mainSections = mainSections.filter((s) => {
      if (seen.has(s)) return false;
      seen.add(s);
      return true;
    });
    sidebarSections = sidebarSections.filter((s) => {
      if (seen.has(s)) return false;
      seen.add(s);
      return true;
    });
    for (const sec of ALL_SECTIONS) {
      if (!seen.has(sec)) {
        mainSections.push(sec);
      }
    }
  }

  const background = safeHex(paletteRaw.background, fallback.palette.background);
  const sidebarBackground = safeHex(paletteRaw.sidebarBackground, fallback.palette.sidebarBackground);
  const accent = safeHex(paletteRaw.accent, fallback.palette.accent);
  const textPrimary = ensureReadableText(
    background,
    safeHex(paletteRaw.textPrimary, fallback.palette.textPrimary),
    false
  );
  const textMuted = ensureReadableText(
    background,
    safeHex(paletteRaw.textMuted, fallback.palette.textMuted),
    true
  );

  // Automatic dark/light contrast guardrails for sidebar & banner headers
  const rawSidebarText = safeHex(
    paletteRaw.sidebarTextPrimary,
    isDarkHex(sidebarBackground) ? "#F8FAFC" : textPrimary
  );
  const rawSidebarMuted = safeHex(
    paletteRaw.sidebarTextMuted,
    isDarkHex(sidebarBackground) ? "#CBD5E1" : textMuted
  );
  const rawSidebarAccent = safeHex(
    paletteRaw.sidebarAccent,
    isDarkHex(sidebarBackground) ? "#93C5FD" : accent
  );

  const sidebarTextPrimary = ensureReadableText(sidebarBackground, rawSidebarText, false);
  const sidebarTextMuted = ensureReadableText(sidebarBackground, rawSidebarMuted, true);
  const sidebarAccent = ensureReadableText(sidebarBackground, rawSidebarAccent, true);

  const headerBackground = safeHex(paletteRaw.headerBackground, fallback.palette.headerBackground);
  const headerText = ensureReadableText(
    headerBackground,
    safeHex(paletteRaw.headerText, isDarkHex(headerBackground) ? "#FFFFFF" : textPrimary),
    false
  );

  const defaultDatePlacement: DesignSpec["decorations"]["datePlacement"] =
    layout === "swiss-date-column" ? "left-column" : fallback.decorations.datePlacement;

  return DesignSpecSchema.parse({
    id: typeof input.id === "string" && input.id.trim() ? input.id.trim() : "reference-extracted",
    name: typeof input.name === "string" && input.name.trim() ? input.name.trim() : "Reference Design",
    description: typeof input.description === "string" ? input.description.trim() : "",
    layout,
    sidebarWidthPercent: clamp(input.sidebarWidthPercent, 24, 40, fallback.sidebarWidthPercent),
    pageSize: input.pageSize === "Letter" ? "Letter" : "A4",
    density: (["compact", "balanced", "airy"].includes(String(input.density))
      ? String(input.density)
      : fallback.density) as DesignSpec["density"],
    palette: {
      background,
      sidebarBackground,
      sidebarTextPrimary,
      sidebarTextMuted,
      sidebarAccent,
      textPrimary,
      textMuted,
      accent,
      divider: safeHex(paletteRaw.divider, fallback.palette.divider),
      headerBackground,
      headerText,
    },
    typography: {
      headingFont: safeFont(typoRaw.headingFont, fallback.typography.headingFont),
      bodyFont: safeFont(typoRaw.bodyFont, fallback.typography.bodyFont),
      nameSizePt: clamp(typoRaw.nameSizePt, 18, 32, fallback.typography.nameSizePt),
      bodySizePt: clamp(typoRaw.bodySizePt, 8.5, 11.5, fallback.typography.bodySizePt),
      sectionTitleUppercase:
        typeof typoRaw.sectionTitleUppercase === "boolean"
          ? typoRaw.sectionTitleUppercase
          : fallback.typography.sectionTitleUppercase,
      sectionTitleTracking: (["tight", "normal", "wide"].includes(String(typoRaw.sectionTitleTracking))
        ? String(typoRaw.sectionTitleTracking)
        : fallback.typography.sectionTitleTracking) as DesignSpec["typography"]["sectionTitleTracking"],
    },
    header: {
      alignment: (["left", "center", "split"].includes(String(headerRaw.alignment))
        ? String(headerRaw.alignment)
        : fallback.header.alignment) as DesignSpec["header"]["alignment"],
      style: (["clean", "bottom-border", "tinted-band", "full-bleed-banner", "accent-left"].includes(
        String(headerRaw.style)
      )
        ? String(headerRaw.style)
        : fallback.header.style) as DesignSpec["header"]["style"],
      contactStyle: (["inline-dots", "inline-pipes", "stacked", "labeled-stacked"].includes(
        String(headerRaw.contactStyle)
      )
        ? String(headerRaw.contactStyle)
        : fallback.header.contactStyle) as DesignSpec["header"]["contactStyle"],
      showContactIcons:
        typeof headerRaw.showContactIcons === "boolean"
          ? headerRaw.showContactIcons
          : fallback.header.showContactIcons,
    },
    photo: {
      enabled: typeof photoRaw.enabled === "boolean" ? photoRaw.enabled : fallback.photo.enabled,
      shape: (["circle", "rounded", "square"].includes(String(photoRaw.shape))
        ? String(photoRaw.shape)
        : fallback.photo.shape) as DesignSpec["photo"]["shape"],
      placement: (["header-left", "header-right", "sidebar-top"].includes(String(photoRaw.placement))
        ? String(photoRaw.placement)
        : isTwoCol
        ? "sidebar-top"
        : fallback.photo.placement) as DesignSpec["photo"]["placement"],
      sizePx: clamp(photoRaw.sizePx, 56, 116, fallback.photo.sizePx),
      border: typeof photoRaw.border === "boolean" ? photoRaw.border : fallback.photo.border,
    },
    decorations: {
      sectionDivider: (["thin-line", "accent-bar", "none", "left-accent"].includes(
        String(decoRaw.sectionDivider)
      )
        ? String(decoRaw.sectionDivider)
        : fallback.decorations.sectionDivider) as DesignSpec["decorations"]["sectionDivider"],
      sectionIconStyle: (["none", "diamond", "circle", "square"].includes(
        String(decoRaw.sectionIconStyle)
      )
        ? String(decoRaw.sectionIconStyle)
        : fallback.decorations.sectionIconStyle) as DesignSpec["decorations"]["sectionIconStyle"],
      skillStyle: (
        ["pills", "accent-pills", "inline-comma", "clean-list", "two-col-list", "bullet-list"].includes(
          String(decoRaw.skillStyle)
        )
          ? String(decoRaw.skillStyle)
          : fallback.decorations.skillStyle
      ) as DesignSpec["decorations"]["skillStyle"],
      bulletStyle: (["disc", "dash", "none"].includes(String(decoRaw.bulletStyle))
        ? String(decoRaw.bulletStyle)
        : fallback.decorations.bulletStyle) as DesignSpec["decorations"]["bulletStyle"],
      entryStyle: (["clean", "timeline-dots", "timeline-diamonds", "left-rule"].includes(
        String(decoRaw.entryStyle)
      )
        ? String(decoRaw.entryStyle)
        : fallback.decorations.entryStyle) as DesignSpec["decorations"]["entryStyle"],
      datePlacement: (["right", "below-title", "left-column"].includes(String(decoRaw.datePlacement))
        ? String(decoRaw.datePlacement)
        : defaultDatePlacement) as DesignSpec["decorations"]["datePlacement"],
      hideSummaryTitle:
        typeof decoRaw.hideSummaryTitle === "boolean"
          ? decoRaw.hideSummaryTitle
          : fallback.decorations.hideSummaryTitle,
      subtitleItalic:
        typeof decoRaw.subtitleItalic === "boolean"
          ? decoRaw.subtitleItalic
          : fallback.decorations.subtitleItalic,
    },
    sections: {
      main: mainSections,
      sidebar: sidebarSections,
      hidden: hiddenSections,
    },
    extractedNotes: typeof input.extractedNotes === "string" ? input.extractedNotes.trim() : undefined,
  });
}
