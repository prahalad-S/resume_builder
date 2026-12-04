import {
  isDarkHex,
  isTwoColumnLayout,
  normalizeDesignSpec,
  type DesignSpec,
  type FontId,
} from "@/lib/schemas/design";

const COLOR_MAP: Array<{ regex: RegExp; hex: string; darkHex?: string }> = [
  { regex: /\b(?:navy|midnight)\b/i, hex: "#1E3A8A", darkHex: "#0F172A" },
  { regex: /\b(?:charcoal|dark\s*gray|dark\s*grey|dark\s*slate|obsidian)\b/i, hex: "#1F2937", darkHex: "#1E293B" },
  { regex: /\b(?:slate)\b/i, hex: "#334155", darkHex: "#1E293B" },
  { regex: /\b(?:black|monochrome|minimal\s*black)\b/i, hex: "#18181B", darkHex: "#18181B" },
  { regex: /\b(?:teal|cyan)\b/i, hex: "#0F766E", darkHex: "#115E59" },
  { regex: /\b(?:emerald|forest|green)\b/i, hex: "#065F46", darkHex: "#064E3B" },
  { regex: /\b(?:blue|cobalt|royal)\b/i, hex: "#1D4ED8", darkHex: "#1E3A8A" },
  { regex: /\b(?:indigo|violet|purple)\b/i, hex: "#4338CA", darkHex: "#312E81" },
  { regex: /\b(?:burgundy|maroon|crimson|wine|red|rose)\b/i, hex: "#9F1239", darkHex: "#881337" },
  { regex: /\b(?:brown|bronze|warm|espresso|terracotta)\b/i, hex: "#78350F", darkHex: "#451A03" },
  { regex: /\b(?:light\s*gray|soft\s*gray|light\s*slate|pastel)\b/i, hex: "#F4F6F9" },
];

/**
 * 100% offline natural-language style refiner — interprets common layout, color, font,
 * density, icon, and timeline tweaks instantaneously with zero API calls.
 */
export function refineDesignLocally(current: DesignSpec, rawInstruction: string): DesignSpec {
  const q = rawInstruction.trim();
  const lower = q.toLowerCase();
  const next: DesignSpec = JSON.parse(JSON.stringify(current)) as DesignSpec;
  const changes: string[] = [];

  // 1. Layout detection
  if (/banner.*(?:2|two)[\s-]*col|(?:2|two)[\s-]*col.*banner|top\s*banner/i.test(lower)) {
    next.layout = "banner-two-column-left";
    next.header.style = "tinted-band";
    changes.push("full-width banner over 2 columns");
  } else if (/right\s*sidebar/i.test(lower)) {
    next.layout = "two-column-right-sidebar";
    changes.push("right sidebar layout");
  } else if (/left\s*sidebar|(?:2|two)[\s-]*col|sidebar/i.test(lower)) {
    if (!isTwoColumnLayout(next.layout) || /left\s*sidebar/i.test(lower)) {
      next.layout = "two-column-left-sidebar";
      changes.push("left sidebar layout");
    }
  } else if (/swiss|date\s*col|left\s*date/i.test(lower)) {
    next.layout = "swiss-date-column";
    next.decorations.datePlacement = "left-column";
    changes.push("Swiss left date-column grid");
  } else if (/split\s*header/i.test(lower)) {
    next.layout = "split-header-single";
    next.header.alignment = "split";
    changes.push("split header layout");
  } else if (/single[\s-]*col|one[\s-]*col|1[\s-]*col|classic\s*layout/i.test(lower)) {
    next.layout = "single-column";
    changes.push("single-column layout");
  }

  // Ensure sidebar sections exist if switched to 2-column
  if (isTwoColumnLayout(next.layout) && next.sections.sidebar.length === 0) {
    next.sections.sidebar = ["skills", "education", "certifications", "languages"];
    next.sections.main = next.sections.main.filter((s) => !next.sections.sidebar.includes(s));
  }

  // 2. Color detection (explicit #HEX or named colors)
  const hexMatch = q.match(/#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/);
  const wantsDark = /\bdark(?:er)?\b/i.test(lower);
  const wantsLight = /\blight(?:er)?\b/i.test(lower);
  const matchedNamed = COLOR_MAP.find((c) => c.regex.test(lower));
  const targetHex = hexMatch
    ? hexMatch[0].toUpperCase()
    : matchedNamed
    ? wantsDark && matchedNamed.darkHex
      ? matchedNamed.darkHex
      : matchedNamed.hex
    : wantsDark
    ? "#1E293B"
    : wantsLight
    ? "#F4F6F9"
    : null;

  if (targetHex) {
    if (/sidebar/i.test(lower)) {
      next.palette.sidebarBackground = targetHex;
      const dark = isDarkHex(targetHex);
      next.palette.sidebarTextPrimary = dark ? "#F8FAFC" : next.palette.textPrimary;
      next.palette.sidebarTextMuted = dark ? "#CBD5E1" : next.palette.textMuted;
      next.palette.sidebarAccent = dark ? "#93C5FD" : next.palette.accent;
      changes.push(`sidebar background ${targetHex}`);
    }
    if (/banner|header\s*bg|header\s*band/i.test(lower)) {
      next.palette.headerBackground = targetHex;
      next.palette.headerText = isDarkHex(targetHex) ? "#FFFFFF" : "#111827";
      next.header.style = "tinted-band";
      changes.push(`header banner ${targetHex}`);
    }
    if (/accent|color|theme|primary/i.test(lower) || (!/sidebar|banner|header/i.test(lower))) {
      next.palette.accent = targetHex;
      if (!isDarkHex(next.palette.sidebarBackground)) {
        next.palette.sidebarAccent = targetHex;
      }
      changes.push(`accent ${targetHex}`);
    }
  }

  // 3. Fonts & Typography
  const fontRules: Array<[RegExp, FontId]> = [
    [/playfair/i, "playfair-display"],
    [/merriweather/i, "merriweather"],
    [/source\s*serif/i, "source-serif-4"],
    [/jakarta/i, "plus-jakarta-sans"],
    [/ibm|plex/i, "ibm-plex-sans"],
    [/dm\s*sans/i, "dm-sans"],
    [/lato/i, "lato"],
    [/inter/i, "inter"],
  ];

  let matchedFont: FontId | null = null;
  for (const [rx, id] of fontRules) {
    if (rx.test(lower)) {
      matchedFont = id;
      break;
    }
  }

  if (matchedFont) {
    if (/heading|title/i.test(lower)) {
      next.typography.headingFont = matchedFont;
    } else if (/body/i.test(lower)) {
      next.typography.bodyFont = matchedFont;
    } else {
      next.typography.headingFont = matchedFont;
      next.typography.bodyFont = matchedFont;
    }
    changes.push(`font ${matchedFont}`);
  } else if (/\bserif|editorial|classic\b/i.test(lower) && !/sans/i.test(lower)) {
    next.typography.headingFont = "playfair-display";
    changes.push("editorial serif headings");
  } else if (/\bsans|modern|clean\b/i.test(lower) && /font|type|heading/i.test(lower)) {
    next.typography.headingFont = "inter";
    next.typography.bodyFont = "inter";
    changes.push("clean sans-serif typography");
  }

  if (/smaller\s*(?:font|text|type|heading)|shrink/i.test(lower)) {
    next.typography.bodySizePt = Math.max(8.5, Number((next.typography.bodySizePt - 0.5).toFixed(1)));
    next.typography.nameSizePt = Math.max(19, next.typography.nameSizePt - 2);
    changes.push("smaller typography");
  } else if (/bigger|larger\s*(?:font|text|type|heading)/i.test(lower)) {
    next.typography.bodySizePt = Math.min(11.2, Number((next.typography.bodySizePt + 0.5).toFixed(1)));
    next.typography.nameSizePt = Math.min(31, next.typography.nameSizePt + 2);
    changes.push("larger typography");
  }

  if (/no\s*uppercase|lowercase|normal\s*case/i.test(lower)) {
    next.typography.sectionTitleUppercase = false;
    changes.push("normal-case titles");
  } else if (/uppercase|all\s*caps/i.test(lower)) {
    next.typography.sectionTitleUppercase = true;
    changes.push("uppercase titles");
  }

  // 4. Density & Page Size
  if (/compact|tight|dense|1\s*page|one\s*page/i.test(lower)) {
    next.density = "compact";
    changes.push("compact spacing");
  } else if (/airy|spacious|breathing|more\s*space|generous/i.test(lower)) {
    next.density = "airy";
    changes.push("airy spacing");
  } else if (/balanced/i.test(lower)) {
    next.density = "balanced";
    changes.push("balanced spacing");
  }

  if (/\bletter\b/i.test(lower)) {
    next.pageSize = "Letter";
    changes.push("US Letter size");
  } else if (/\ba4\b/i.test(lower)) {
    next.pageSize = "A4";
    changes.push("A4 size");
  }

  // 5. Icons, Timelines, Dividers, Skills, Header Alignment
  if (/no\s*icons|hide\s*icons|remove\s*icons/i.test(lower)) {
    next.header.showContactIcons = false;
    changes.push("hidden contact icons");
  } else if (/icons?/i.test(lower)) {
    next.header.showContactIcons = true;
    changes.push("contact icons");
  }

  if (/diamond|rotated\s*square/i.test(lower)) {
    next.decorations.sectionIconStyle = "diamond";
    next.decorations.entryStyle = "timeline-diamonds";
    next.decorations.sectionDivider = "none";
    next.decorations.datePlacement = "left-column";
    next.layout = "swiss-date-column";
    changes.push("rotated diamond section icons + diamond timeline");
  } else if (/circle\s*icon/i.test(lower)) {
    next.decorations.sectionIconStyle = "circle";
    changes.push("circular section icons");
  } else if (/square\s*icon/i.test(lower)) {
    next.decorations.sectionIconStyle = "square";
    changes.push("square section icons");
  } else if (/timeline|nodes?|dots/i.test(lower)) {
    next.decorations.entryStyle = "timeline-dots";
    changes.push("timeline dots");
  } else if (/left\s*rule|vertical\s*line|left\s*border/i.test(lower)) {
    next.decorations.entryStyle = "left-rule";
    changes.push("left accent rule on entries");
  } else if (/no\s*timeline|clean\s*entries/i.test(lower)) {
    next.decorations.entryStyle = "clean";
    next.decorations.sectionIconStyle = "none";
    changes.push("clean entry layout");
  }

  if (/full[\s-]*bleed/i.test(lower)) {
    next.header.style = "full-bleed-banner";
    changes.push("full-bleed top banner");
  }
  if (/labeled\s*contact/i.test(lower)) {
    next.header.contactStyle = "labeled-stacked";
    changes.push("labeled contact lines");
  }
  if (/italic/i.test(lower)) {
    next.decorations.subtitleItalic = true;
    changes.push("italic company/school subtitles");
  }

  if (/accent\s*pills/i.test(lower)) {
    next.decorations.skillStyle = "accent-pills";
    changes.push("accent skill pills");
  } else if (/pills|tags|chips|badges/i.test(lower)) {
    next.decorations.skillStyle = "pills";
    changes.push("skill pills");
  } else if (/two[\s-]*col\s*skills|skill\s*grid/i.test(lower)) {
    next.decorations.skillStyle = "two-col-list";
    changes.push("2-column skill grid");
  } else if (/comma|inline\s*skills/i.test(lower)) {
    next.decorations.skillStyle = "inline-comma";
    changes.push("inline comma skills");
  }

  if (/center(?:ed)?/i.test(lower)) {
    next.header.alignment = "center";
    changes.push("centered header");
  } else if (/left[\s-]*align/i.test(lower)) {
    next.header.alignment = "left";
    changes.push("left-aligned header");
  }

  if (/dash\s*bullet/i.test(lower)) {
    next.decorations.bulletStyle = "dash";
    changes.push("dash bullets");
  } else if (/no\s*bullet/i.test(lower)) {
    next.decorations.bulletStyle = "none";
    changes.push("no bullets");
  }

  if (/accent\s*bar/i.test(lower)) {
    next.decorations.sectionDivider = "accent-bar";
    changes.push("accent bar dividers");
  } else if (/no\s*dividers?|no\s*lines/i.test(lower)) {
    next.decorations.sectionDivider = "none";
    changes.push("no section dividers");
  }

  next.id = "custom";
  next.extractedNotes =
    changes.length > 0
      ? `Applied locally: ${changes.join(", ")}.`
      : "No matching style keyword found locally — try phrases like 'dark navy sidebar', 'contact icons', 'timeline dots', 'serif', or 'compact'.";

  return normalizeDesignSpec(next, current);
}
