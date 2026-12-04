import { NextRequest, NextResponse } from "next/server";
import {
  createInteractionWithFallback,
  extractJsonObject,
  formatGeminiError,
  getGeminiClient,
  hasGeminiKey,
  isTransientGeminiError,
} from "@/lib/gemini/client";
import { polishBulletsLocally, polishSummaryLocally } from "@/lib/local/localTextPolisher";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      kind?: "summary" | "bullets";
      mode?: "local" | "ai";
      text?: string;
      bullets?: string[];
      context?: string;
    };

    const kind = body.kind === "summary" ? "summary" : "bullets";
    const apiKeyOverride = req.headers.get("x-gemini-api-key");

    const runLocal = () => {
      if (kind === "summary") {
        return { text: polishSummaryLocally(body.text || ""), engine: "local" as const };
      }
      return {
        bullets: polishBulletsLocally(Array.isArray(body.bullets) ? body.bullets : []),
        engine: "local" as const,
      };
    };

    if (kind === "summary" && !(body.text || "").trim()) {
      return NextResponse.json({ error: "Summary text is empty." }, { status: 400 });
    }
    if (
      kind === "bullets" &&
      (!Array.isArray(body.bullets) || body.bullets.filter((b) => String(b).trim()).length === 0)
    ) {
      return NextResponse.json({ error: "No bullet points to polish." }, { status: 400 });
    }

    // 1. Local Zero-API mode
    if (body.mode === "local" || !hasGeminiKey(apiKeyOverride)) {
      return NextResponse.json(runLocal());
    }

    // 2. Gemini AI mode with fallback chain + seamless local fallback on 503/429
    try {
      const ai = getGeminiClient(apiKeyOverride);
      let prompt = "";
      if (kind === "summary") {
        prompt = `You are a minimalist executive resume editor.
Tighten and polish this professional summary into 2-3 crisp, clear sentences.
STRICT RULE: Never invent metrics, years, companies, or skills.
${body.context ? `Role context: ${body.context}\n` : ""}
Original summary:
${(body.text || "").trim()}

Return ONLY valid JSON: { "text": "polished summary string" }`;
      } else {
        const bullets = (body.bullets || []).map((b) => String(b).trim()).filter(Boolean);
        prompt = `You are a minimalist executive resume editor.
Tighten these resume bullets with strong action verbs and remove filler words.
STRICT RULE: Preserve ALL factual details, technologies, and numbers accurately. Keep the same number of bullets.
${body.context ? `Role context: ${body.context}\n` : ""}
Original bullets:
${bullets.map((b, i) => `${i + 1}. ${b}`).join("\n")}

Return ONLY valid JSON: { "bullets": ["polished bullet 1", "..."] }`;
      }

      const { outputText } = await createInteractionWithFallback(ai, {
        input: prompt,
        store: false,
        response_format: { type: "text", mime_type: "application/json" },
        generation_config: { temperature: 0.25 },
      });

      const parsed = extractJsonObject(outputText) as { text?: string; bullets?: string[] };
      if (kind === "summary") {
        return NextResponse.json({
          text:
            typeof parsed.text === "string" && parsed.text.trim() ? parsed.text.trim() : body.text,
          engine: "ai",
        });
      }

      const polishedBullets = Array.isArray(parsed.bullets)
        ? parsed.bullets.map((b) => String(b).trim()).filter(Boolean)
        : body.bullets;

      return NextResponse.json({ bullets: polishedBullets, engine: "ai" });
    } catch (aiErr) {
      if (isTransientGeminiError(aiErr)) {
        return NextResponse.json({
          ...runLocal(),
          engine: "local-fallback",
          notice: "Gemini was busy — polished cleanly using the local offline engine.",
        });
      }
      throw aiErr;
    }
  } catch (err) {
    const { message, status } = formatGeminiError(err, "Failed to polish resume text.");
    return NextResponse.json({ error: message }, { status });
  }
}
