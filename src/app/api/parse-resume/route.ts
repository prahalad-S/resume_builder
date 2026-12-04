import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractText } from "unpdf";
import {
  createInteractionWithFallback,
  extractJsonObject,
  formatGeminiError,
  getGeminiClient,
  hasGeminiKey,
  isTransientGeminiError,
} from "@/lib/gemini/client";
import { normalizeResumeData } from "@/lib/schemas/resume";
import { parseResumeLocally } from "@/lib/local/localResumeParser";

export const runtime = "nodejs";

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

const RESUME_PARSE_PROMPT = `You are an expert resume parser. Extract ALL factual information from the provided resume into a clean JSON object.
Do not invent or hallucinate experience, metrics, dates, or contact details. Preserve original wording and bullet points accurately, cleaning up broken PDF line-wraps.

Return ONLY valid JSON matching this exact structure:
{
  "basics": {
    "fullName": "string",
    "headline": "string",
    "email": "string",
    "phone": "string",
    "location": "string",
    "website": "string",
    "linkedin": "string",
    "github": "string",
    "summary": "string"
  },
  "experience": [
    {
      "company": "string",
      "role": "string",
      "location": "string",
      "startDate": "string",
      "endDate": "string",
      "current": false,
      "bullets": ["string"]
    }
  ],
  "education": [
    {
      "institution": "string",
      "degree": "string",
      "field": "string",
      "location": "string",
      "startDate": "string",
      "endDate": "string",
      "gpa": "string",
      "highlights": ["string"]
    }
  ],
  "skills": [{ "category": "string", "items": ["string"] }],
  "projects": [
    {
      "name": "string",
      "role": "string",
      "url": "string",
      "date": "string",
      "technologies": ["string"],
      "bullets": ["string"]
    }
  ],
  "certifications": [{ "name": "string", "issuer": "string", "date": "string", "url": "string" }],
  "languages": [{ "name": "string", "proficiency": "string" }],
  "customSections": [
    {
      "title": "string",
      "items": [{ "heading": "string", "subheading": "string", "date": "string", "details": ["string"] }]
    }
  ]
}`;

type InteractionInputPart =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mime_type: string }
  | { type: "document"; data: string; mime_type: string };

async function extractLocalTextFromPdf(buffer: Buffer): Promise<string> {
  const result = await extractText(new Uint8Array(buffer), { mergePages: true });
  return result.text || "";
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const rawTextInput = formData.get("rawText");
    const modeParam = String(formData.get("mode") || "local").toLowerCase();
    const apiKeyOverride = req.headers.get("x-gemini-api-key");

    let extractedPlainText: string | null = null;
    let mediaPart: InteractionInputPart | null = null;

    if (typeof rawTextInput === "string" && rawTextInput.trim().length > 0) {
      extractedPlainText = rawTextInput.trim();
    } else if (file instanceof File) {
      if (file.size > MAX_BYTES) {
        return NextResponse.json(
          { error: "File exceeds the 15 MB size limit." },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const nameLower = file.name.toLowerCase();
      const mime = file.type || "";

      if (
        nameLower.endsWith(".docx") ||
        mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      ) {
        const extracted = await mammoth.extractRawText({ buffer });
        if (!extracted.value.trim()) {
          return NextResponse.json(
            { error: "Could not extract readable text from this Word document." },
            { status: 400 }
          );
        }
        extractedPlainText = extracted.value;
      } else if (
        nameLower.endsWith(".txt") ||
        nameLower.endsWith(".md") ||
        mime.startsWith("text/")
      ) {
        extractedPlainText = buffer.toString("utf-8");
      } else if (nameLower.endsWith(".pdf") || mime === "application/pdf") {
        mediaPart = {
          type: "document",
          data: buffer.toString("base64"),
          mime_type: "application/pdf",
        };
        try {
          const pdfText = await extractLocalTextFromPdf(buffer);
          if (pdfText.trim().length > 20) {
            extractedPlainText = pdfText;
          }
        } catch {
          // Scanned PDF without text layer — only Gemini Vision can read it
        }
      } else if (mime.startsWith("image/")) {
        mediaPart = {
          type: "image",
          data: buffer.toString("base64"),
          mime_type: mime,
        };
      } else {
        return NextResponse.json(
          {
            error:
              "Unsupported file format. Please upload a PDF, Word (.docx), TXT, or image file.",
          },
          { status: 400 }
        );
      }
    } else {
      return NextResponse.json(
        { error: "Please upload a resume file or paste resume text." },
        { status: 400 }
      );
    }

    // 1. Local (Zero-API) mode — instant, works offline, never hits 503
    if (modeParam === "local" || !hasGeminiKey(apiKeyOverride)) {
      if (extractedPlainText) {
        const resume = parseResumeLocally(extractedPlainText);
        return NextResponse.json({
          resume,
          engine: "local",
          notice: "Parsed locally (zero API) — review & tweak any fields in the editor.",
        });
      }
      return NextResponse.json(
        {
          error:
            "This file appears to be an image or scanned PDF without selectable text. Paste text, upload a text-based PDF/DOCX, or switch to Gemini AI mode.",
        },
        { status: 400 }
      );
    }

    // 2. Gemini AI mode with automatic model fallback + seamless Local fallback on 503/429
    try {
      const ai = getGeminiClient(apiKeyOverride);
      const input: InteractionInputPart[] = [{ type: "text", text: RESUME_PARSE_PROMPT }];
      if (mediaPart) {
        input.push(mediaPart);
      } else if (extractedPlainText) {
        input.push({ type: "text", text: `--- RESUME CONTENT ---\n${extractedPlainText}` });
      }

      const { outputText, modelUsed } = await createInteractionWithFallback(ai, {
        input,
        store: false,
        response_format: { type: "text", mime_type: "application/json" },
        generation_config: { temperature: 0.1 },
      });

      const parsedJson = extractJsonObject(outputText);
      const resume = normalizeResumeData(parsedJson);

      return NextResponse.json({ resume, engine: "ai", modelUsed });
    } catch (aiErr) {
      if (extractedPlainText && isTransientGeminiError(aiErr)) {
        const resume = parseResumeLocally(extractedPlainText);
        return NextResponse.json({
          resume,
          engine: "local-fallback",
          notice: "Gemini was temporarily busy — parsed cleanly using the local offline engine.",
        });
      }
      throw aiErr;
    }
  } catch (err) {
    const { message, status } = formatGeminiError(err, "Failed to parse resume.");
    return NextResponse.json({ error: message }, { status });
  }
}
