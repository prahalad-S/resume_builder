import { NextRequest, NextResponse } from "next/server";
import { chromium, type Browser } from "playwright";
import { normalizeResumeData } from "@/lib/schemas/resume";
import { normalizeDesignSpec } from "@/lib/schemas/design";
import { DEFAULT_DESIGN } from "@/lib/presets";
import { buildPrintableResumeHtml } from "@/lib/export/pdfHtml";

export const runtime = "nodejs";

function safeFilename(name: string): string {
  const cleaned = name
    .trim()
    .replace(/[^a-zA-Z0-9\s_-]/g, "")
    .replace(/\s+/g, "_");
  return cleaned ? `${cleaned}_Resume.pdf` : "Minimalist_Resume.pdf";
}

async function launchHeadlessBrowser(): Promise<Browser> {
  const attempts: Array<Parameters<typeof chromium.launch>[0]> = [
    { headless: true },
    { headless: true, channel: "msedge" },
    { headless: true, channel: "chrome" },
  ];

  let lastError: unknown = null;
  for (const opts of attempts) {
    try {
      return await chromium.launch(opts);
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Could not launch Chromium/Edge/Chrome for PDF export.");
}

export async function POST(req: NextRequest) {
  let browser: Browser | null = null;
  try {
    const body = (await req.json()) as {
      resume?: unknown;
      design?: unknown;
      photoDataUrl?: string | null;
    };

    const resume = normalizeResumeData(body.resume);
    const design = normalizeDesignSpec(body.design, DEFAULT_DESIGN);
    const photoDataUrl = typeof body.photoDataUrl === "string" ? body.photoDataUrl : null;

    const html = buildPrintableResumeHtml(resume, design, photoDataUrl);
    browser = await launchHeadlessBrowser();

    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle", timeout: 15000 }).catch(async () => {
      // Fallback if external Google Fonts cannot be fetched offline
      await page.setContent(html, { waitUntil: "load", timeout: 10000 });
    });

    const pdfBuffer = await page.pdf({
      format: design.pageSize,
      printBackground: true,
      preferCSSPageSize: true,
      margin: { top: "0px", right: "0px", bottom: "0px", left: "0px" },
    });

    const filename = safeFilename(resume.basics.fullName);

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to generate PDF.";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    if (browser) {
      await browser.close().catch(() => {});
    }
  }
}
