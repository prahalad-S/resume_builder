import { NextRequest, NextResponse } from "next/server";
import { normalizeResumeData } from "@/lib/schemas/resume";
import { normalizeDesignSpec } from "@/lib/schemas/design";
import { DEFAULT_DESIGN } from "@/lib/presets";
import { buildResumeDocxBuffer } from "@/lib/export/docxBuilder";

export const runtime = "nodejs";

function safeFilename(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]/g, "")
    .replace(/\s+/g, "_");
  return cleaned ? `${cleaned}_Resume.docx` : "Minimalist_Resume.docx";
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      resume?: unknown;
      design?: unknown;
      photoDataUrl?: string | null;
    };

    const resume = normalizeResumeData(body.resume);
    const design = normalizeDesignSpec(body.design, DEFAULT_DESIGN);
    const photoDataUrl = typeof body.photoDataUrl === "string" ? body.photoDataUrl : null;

    const buffer = await buildResumeDocxBuffer(resume, design, photoDataUrl);
    const filename = safeFilename(resume.basics.fullName);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate Word document.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
