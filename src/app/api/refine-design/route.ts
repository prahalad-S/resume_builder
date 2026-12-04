import { NextRequest, NextResponse } from "next/server";
import {
  createInteractionWithFallback,
  extractJsonObject,
  formatGeminiError,
  getGeminiClient,
  hasGeminiKey,
  isTransientGeminiError,
} from "@/lib/gemini/client";
import { normalizeDesignSpec } from "@/lib/schemas/design";
import { DEFAULT_DESIGN } from "@/lib/presets";
import { refineDesignLocally } from "@/lib/local/localStyleRefiner";

export const runtime = "nodejs";

const REFINE_SYSTEM_PROMPT = `You are a minimalist resume design director.
Update ONLY the relevant fields in the current DesignSpec JSON to fulfill the user's style request while maintaining strong WCAG text contrast.
Allowed layouts: "single-column", "split-header-single", "swiss-date-column", "two-column-left-sidebar", "two-column-right-sidebar", "banner-two-column-left"
Allowed fonts: "inter", "plus-jakarta-sans", "dm-sans", "ibm-plex-sans", "lato", "playfair-display", "merriweather", "source-serif-4"
Allowed sectionDivider: "thin-line", "accent-bar", "none", "left-accent"
Allowed skillStyle: "pills", "accent-pills", "inline-comma", "clean-list", "two-col-list"
Allowed entryStyle: "clean", "timeline-dots", "left-rule"
Allowed datePlacement: "right", "below-title", "left-column"
Return ONLY the complete updated DesignSpec JSON object with a concise 1-sentence summary in "extractedNotes".`;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      design?: unknown;
      instruction?: string;
      mode?: "local" | "ai";
      referenceImageDataUrl?: string | null;
    };

    const instruction = typeof body.instruction === "string" ? body.instruction.trim() : "";
    if (!instruction) {
      return NextResponse.json(
        { error: "Please enter a style tweak instruction." },
        { status: 400 }
      );
    }

    const currentDesign = normalizeDesignSpec(body.design, DEFAULT_DESIGN);
    const apiKeyOverride = req.headers.get("x-gemini-api-key");

    // 1. Local Zero-API mode
    if (body.mode === "local" || !hasGeminiKey(apiKeyOverride)) {
      const design = refineDesignLocally(currentDesign, instruction);
      return NextResponse.json({ design, engine: "local" });
    }

    // 2. Gemini AI with fallback chain + seamless local fallback on 503/429
    try {
      const ai = getGeminiClient(apiKeyOverride);
      const inputParts: Array<
        | { type: "text"; text: string }
        | { type: "image"; data: string; mime_type: string }
      > = [
        {
          type: "text",
          text: `${REFINE_SYSTEM_PROMPT}\n\nCurrent DesignSpec JSON:\n${JSON.stringify(
            currentDesign,
            null,
            2
          )}\n\nUser request:\n${instruction}`,
        },
      ];

      if (
        typeof body.referenceImageDataUrl === "string" &&
        body.referenceImageDataUrl.startsWith("data:image/")
      ) {
        const match = body.referenceImageDataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (match && match[2].length < 8_000_000) {
          inputParts.push({ type: "image", mime_type: match[1], data: match[2] });
        }
      }

      const { outputText, modelUsed } = await createInteractionWithFallback(ai, {
        input: inputParts,
        store: false,
        response_format: { type: "text", mime_type: "application/json" },
        generation_config: { temperature: 0.2 },
      });

      const parsedJson = extractJsonObject(outputText);
      const design = normalizeDesignSpec(parsedJson, currentDesign);
      return NextResponse.json({ design, engine: "ai", modelUsed });
    } catch (aiErr) {
      if (isTransientGeminiError(aiErr)) {
        const design = refineDesignLocally(currentDesign, instruction);
        return NextResponse.json({
          design,
          engine: "local-fallback",
          notice: "Gemini was busy — applied style tweak locally.",
        });
      }
      throw aiErr;
    }
  } catch (err) {
    const { message, status } = formatGeminiError(err, "Failed to refine design.");
    return NextResponse.json({ error: message }, { status });
  }
}
