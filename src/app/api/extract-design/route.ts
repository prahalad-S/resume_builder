import { NextRequest, NextResponse } from "next/server";
import {
  createInteractionWithFallback,
  extractJsonObject,
  formatGeminiError,
  getGeminiClient,
} from "@/lib/gemini/client";
import { normalizeDesignSpec } from "@/lib/schemas/design";
import { DEFAULT_DESIGN } from "@/lib/presets";

export const runtime = "nodejs";

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

const DESIGN_EXTRACT_PROMPT = `You are a senior editorial and UI/UX resume designer.
Analyze the uploaded reference resume image, screenshot, or PDF strictly for its VISUAL DESIGN SYSTEM (ignore the person's text content).
Translate its look and feel into a clean, minimalist, ATS-safe DesignSpec JSON object so another user's resume adopts the same visual style.

Allowed font IDs ONLY:
"inter", "plus-jakarta-sans", "dm-sans", "ibm-plex-sans", "lato", "playfair-display", "merriweather", "source-serif-4"

Allowed layout values ONLY:
"single-column" | "split-header-single" | "swiss-date-column" | "two-column-left-sidebar" | "two-column-right-sidebar" | "banner-two-column-left"

Allowed section IDs ONLY:
"summary", "experience", "projects", "education", "skills", "certifications", "languages", "custom"

Return ONLY valid JSON matching this schema:
{
  "name": "short descriptive style name",
  "description": "1-sentence description",
  "layout": "single-column | split-header-single | swiss-date-column | two-column-left-sidebar | two-column-right-sidebar | banner-two-column-left",
  "sidebarWidthPercent": 31,
  "pageSize": "A4 | Letter",
  "density": "compact | balanced | airy",
  "palette": {
    "background": "#FFFFFF",
    "sidebarBackground": "#1E293B",
    "sidebarTextPrimary": "#F8FAFC",
    "sidebarTextMuted": "#CBD5E1",
    "sidebarAccent": "#93C5FD",
    "textPrimary": "#111827",
    "textMuted": "#52525B",
    "accent": "#1D4ED8",
    "divider": "#E2E8F0",
    "headerBackground": "#1E293B",
    "headerText": "#FFFFFF"
  },
  "typography": {
    "headingFont": "inter",
    "bodyFont": "inter",
    "nameSizePt": 24,
    "bodySizePt": 9.8,
    "sectionTitleUppercase": true,
    "sectionTitleTracking": "tight | normal | wide"
  },
  "header": {
    "alignment": "left | center | split",
    "style": "clean | bottom-border | tinted-band | full-bleed-banner | accent-left",
    "contactStyle": "inline-dots | inline-pipes | stacked | labeled-stacked",
    "showContactIcons": true
  },
  "photo": {
    "enabled": false,
    "shape": "circle | rounded | square",
    "placement": "header-left | header-right | sidebar-top",
    "sizePx": 84,
    "border": false
  },
  "decorations": {
    "sectionDivider": "thin-line | accent-bar | none | left-accent",
    "sectionIconStyle": "none | diamond | circle | square",
    "skillStyle": "pills | accent-pills | inline-comma | clean-list | two-col-list | bullet-list",
    "bulletStyle": "disc | dash | none",
    "entryStyle": "clean | timeline-dots | timeline-diamonds | left-rule",
    "datePlacement": "right | below-title | left-column",
    "hideSummaryTitle": false,
    "subtitleItalic": false
  },
  "sections": {
    "main": ["summary", "experience", "projects", "custom"],
    "sidebar": ["skills", "education", "certifications", "languages"],
    "hidden": []
  },
  "extractedNotes": "2 concise sentences explaining key visual traits captured."
}`;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const apiKeyOverride = req.headers.get("x-gemini-api-key");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload a reference image (PNG, JPG, WebP) or PDF." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Reference file exceeds the 15 MB size limit." },
        { status: 400 }
      );
    }

    const nameLower = file.name.toLowerCase();
    const mime =
      file.type ||
      (nameLower.endsWith(".pdf")
        ? "application/pdf"
        : nameLower.endsWith(".jpg") || nameLower.endsWith(".jpeg")
        ? "image/jpeg"
        : nameLower.endsWith(".webp")
        ? "image/webp"
        : "image/png");

    const allowed =
      mime === "application/pdf" ||
      mime === "image/png" ||
      mime === "image/jpeg" ||
      mime === "image/webp";

    if (!allowed) {
      return NextResponse.json(
        { error: "Supported reference formats are PNG, JPG, WebP, and PDF." },
        { status: 400 }
      );
    }

    const ai = getGeminiClient(apiKeyOverride);
    const buffer = Buffer.from(await file.arrayBuffer());
    const mediaPart =
      mime === "application/pdf"
        ? {
            type: "document" as const,
            data: buffer.toString("base64"),
            mime_type: "application/pdf" as const,
          }
        : {
            type: "image" as const,
            data: buffer.toString("base64"),
            mime_type: mime,
          };

    const { outputText, modelUsed } = await createInteractionWithFallback(ai, {
      input: [{ type: "text", text: DESIGN_EXTRACT_PROMPT }, mediaPart],
      store: false,
      response_format: { type: "text", mime_type: "application/json" },
      generation_config: { temperature: 0.2 },
    });

    const parsedJson = extractJsonObject(outputText);
    const design = normalizeDesignSpec(parsedJson, DEFAULT_DESIGN);

    return NextResponse.json({ design, engine: "ai", modelUsed });
  } catch (err) {
    const { message, status } = formatGeminiError(err, "Failed to extract reference design.");
    return NextResponse.json({ error: message }, { status });
  }
}
