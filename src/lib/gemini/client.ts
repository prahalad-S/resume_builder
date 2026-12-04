import { GoogleGenAI } from "@google/genai";

const LEGACY_MODEL_PATTERN = /^(?:models\/)?gemini-(?:1\.5|2\.0|2\.5)-/i;

export function getGeminiModel(): string {
  const configured = (process.env.GEMINI_MODEL || "").trim();
  if (!configured || LEGACY_MODEL_PATTERN.test(configured)) {
    return "gemini-3.5-flash-lite";
  }
  return configured;
}

export function getModelFallbackChain(): string[] {
  const primary = getGeminiModel();
  const candidates = [primary, "gemini-3.5-flash-lite", "gemini-4-hydrogen", "gemini-4-argon"];
  return Array.from(new Set(candidates));
}

export function hasGeminiKey(overrideKey?: string | null): boolean {
  return Boolean((overrideKey?.trim() || process.env.GEMINI_API_KEY || "").trim());
}

export function getGeminiClient(overrideKey?: string | null): GoogleGenAI {
  const apiKey = (overrideKey?.trim() || process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Switch to Local (Zero API) mode or add GEMINI_API_KEY to .env.local."
    );
  }
  return new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
}

export function isTransientGeminiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|UNAVAILABLE|high demand|429|RESOURCE_EXHAUSTED|overloaded|ETIMEDOUT|ECONNRESET|fetch failed/i.test(
    msg
  );
}

export interface FallbackInteractionParams {
  input:
    | string
    | Array<
        | { type: "text"; text: string }
        | { type: "image"; data: string; mime_type: string }
        | { type: "document"; data: string; mime_type: string }
      >;
  store?: boolean;
  response_format?: { type: "text"; mime_type: "application/json" | "text/plain" };
  generation_config?: { temperature?: number };
}

/**
 * Calls ai.interactions.create trying the fallback model chain automatically on 503/429 demand spikes.
 */
export async function createInteractionWithFallback(
  ai: GoogleGenAI,
  params: FallbackInteractionParams
): Promise<{ outputText: string; modelUsed: string }> {
  const models = getModelFallbackChain();
  let lastError: unknown = null;

  for (const model of models) {
    try {
      const interaction = await ai.interactions.create({
        ...params,
        model,
        stream: false,
      });
      const text = interaction.output_text;
      if (text) {
        return { outputText: text, modelUsed: model };
      }
      lastError = new Error(`Model ${model} returned an empty response.`);
    } catch (err) {
      lastError = err;
      // Only try next model on transient overload/rate-limit/not-found errors
      const msg = err instanceof Error ? err.message : "";
      if (isTransientGeminiError(err) || /NOT_FOUND|404/i.test(msg)) {
        continue;
      }
      throw err;
    }
  }

  throw lastError ?? new Error("All Gemini models are currently unavailable.");
}

export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const cleaned = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("AI response did not contain valid JSON.");
  }
}

export function formatGeminiError(
  err: unknown,
  fallback: string
): { message: string; status: number } {
  const raw = err instanceof Error ? err.message : fallback;

  if (raw.includes("GEMINI_API_KEY")) {
    return { message: raw, status: 400 };
  }
  if (/API_KEY_INVALID|API key not valid|401|PERMISSION_DENIED/i.test(raw)) {
    return {
      message:
        "Your Gemini API key was rejected. Switch to Local (Zero API) mode or check GEMINI_API_KEY.",
      status: 401,
    };
  }
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return {
      message:
        "Gemini is experiencing temporary high demand (503). Switch to Local (Zero API) mode to continue instantly without an API.",
      status: 503,
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota|rate limit/i.test(raw)) {
    return {
      message:
        "Gemini API quota reached (429). Switch to Local (Zero API) mode to continue without an API.",
      status: 429,
    };
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return {
      message: `Configured Gemini model (${getGeminiModel()}) was not found. Try gemini-3.5-flash-lite or gemini-4-hydrogen.`,
      status: 400,
    };
  }

  const jsonStart = raw.indexOf("{");
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(raw.slice(jsonStart)) as { error?: { message?: string } };
      if (parsed.error?.message) {
        return { message: parsed.error.message, status: 500 };
      }
    } catch {
      // fall through
    }
  }

  return { message: raw || fallback, status: 500 };
}
