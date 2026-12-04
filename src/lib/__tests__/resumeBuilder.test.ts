import { describe, it, expect } from "vitest";
import { normalizeResumeData, SAMPLE_RESUME } from "@/lib/schemas/resume";
import { isDarkHex, normalizeDesignSpec } from "@/lib/schemas/design";
import { DEFAULT_DESIGN, DESIGN_PRESETS } from "@/lib/presets";
import { buildResumeDocxBuffer } from "@/lib/export/docxBuilder";
import { buildPrintableResumeHtml } from "@/lib/export/pdfHtml";
import { formatGeminiError } from "@/lib/gemini/client";
import { parseResumeLocally } from "@/lib/local/localResumeParser";
import { refineDesignLocally } from "@/lib/local/localStyleRefiner";
import { polishBulletsLocally, polishSummaryLocally } from "@/lib/local/localTextPolisher";

// Minimal 1x1 PNG data URL for testing embedded photo export
const TINY_PNG_DATA_URL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

describe("ResumeData normalization", () => {
  it("normalizes partial AI output and assigns unique IDs", () => {
    const normalized = normalizeResumeData({
      basics: { fullName: "  Alex Rivera ", email: "alex@example.com" },
      experience: [
        {
          company: "Acme Corp",
          role: "Engineer",
          bullets: ["Shipped v2", "  ", "Cut latency 30%"],
        },
      ],
      skills: [{ category: "Languages", items: ["TypeScript", "Python"] }],
    });

    expect(normalized.basics.fullName).toBe("Alex Rivera");
    expect(normalized.experience).toHaveLength(1);
    expect(normalized.experience[0].id).toMatch(/^exp_/);
    expect(normalized.experience[0].bullets).toEqual(["Shipped v2", "Cut latency 30%"]);
    expect(normalized.skills[0].items).toEqual(["TypeScript", "Python"]);
  });
});

describe("DesignSpec normalization & WCAG contrast", () => {
  it("falls back safely on invalid hex colors and maps unknown fonts", () => {
    const normalized = normalizeDesignSpec(
      {
        name: "Extracted Editorial",
        layout: "two-column-left-sidebar",
        palette: {
          accent: "not-a-color",
          sidebarBackground: "#f0f4f8",
        },
        typography: {
          headingFont: "Georgia Serif",
          bodyFont: "Plus Jakarta Sans",
          nameSizePt: 99,
        },
        sections: {
          main: ["summary", "experience"],
          sidebar: ["skills", "education"],
        },
      },
      DEFAULT_DESIGN
    );

    expect(normalized.layout).toBe("two-column-left-sidebar");
    expect(normalized.palette.accent).toBe(DEFAULT_DESIGN.palette.accent);
    expect(normalized.palette.sidebarBackground).toBe("#F0F4F8");
    expect(normalized.typography.headingFont).toBe("source-serif-4");
    expect(normalized.typography.bodyFont).toBe("plus-jakarta-sans");
    expect(normalized.typography.nameSizePt).toBe(32);
    expect(normalized.sections.sidebar).toEqual(["skills", "education"]);
    expect(normalized.sections.main).toContain("projects");
    expect(normalized.sections.main).not.toContain("skills");
  });

  it("auto-corrects dark sidebar text to light readable colors when contrast is poor", () => {
    const normalized = normalizeDesignSpec(
      {
        layout: "two-column-left-sidebar",
        palette: {
          sidebarBackground: "#1E293B",
          sidebarTextPrimary: "#111827", // low contrast on dark navy!
          sidebarTextMuted: "#334155",
        },
      },
      DEFAULT_DESIGN
    );

    expect(isDarkHex(normalized.palette.sidebarBackground)).toBe(true);
    expect(isDarkHex(normalized.palette.sidebarTextPrimary)).toBe(false);
    expect(isDarkHex(normalized.palette.sidebarTextMuted)).toBe(false);
  });
});

describe("DOCX export builder (v2 parity)", () => {
  it("generates valid .docx archives for all 6 built-in presets including dark sidebar & swiss timeline", async () => {
    for (const preset of DESIGN_PRESETS) {
      const buf = await buildResumeDocxBuffer(SAMPLE_RESUME, preset, TINY_PNG_DATA_URL);
      expect(Buffer.isBuffer(buf)).toBe(true);
      expect(buf.length).toBeGreaterThan(4000);
      expect(buf.subarray(0, 2).toString("utf-8")).toBe("PK");
    }
  });

  it("generates valid .docx for banner-two-column-left layout", async () => {
    const bannerDesign = normalizeDesignSpec(
      {
        layout: "banner-two-column-left",
        palette: { headerBackground: "#0F172A", sidebarBackground: "#F1F5F9" },
        photo: { enabled: true, shape: "circle", placement: "header-right" },
      },
      DEFAULT_DESIGN
    );
    const buf = await buildResumeDocxBuffer(SAMPLE_RESUME, bannerDesign, TINY_PNG_DATA_URL);
    expect(buf.length).toBeGreaterThan(4500);
    expect(buf.subarray(0, 2).toString("utf-8")).toBe("PK");
  });
});

describe("Printable PDF HTML builder (v2 parity)", () => {
  it("renders dark sidebar colors, SVG contact icons, and escaped content", () => {
    const darkPreset = DESIGN_PRESETS.find((p) => p.id === "executive-dark-sidebar")!;
    const resumeWithSpecial = {
      ...SAMPLE_RESUME,
      basics: { ...SAMPLE_RESUME.basics, fullName: "A & B <Design>" },
    };
    const html = buildPrintableResumeHtml(resumeWithSpecial, darkPreset, TINY_PNG_DATA_URL);
    expect(html).toContain("@page");
    expect(html).toContain("size: A4;");
    expect(html).toContain("A &amp; B &lt;Design&gt;");
    expect(html).toContain("#1E293B");
    expect(html).toContain("<colgroup>");
    expect(html).toContain("<svg");
    expect(html).toContain(TINY_PNG_DATA_URL);
  });

  it("renders Diamond Timeline preset with rotated diamond icons, left dates, and labeled contacts", () => {
    const diamondPreset = DESIGN_PRESETS.find((p) => p.id === "diamond-timeline")!;
    const html = buildPrintableResumeHtml(SAMPLE_RESUME, diamondPreset, null);
    expect(html).toContain("rotate(45deg)");
    expect(html).toContain("E-mail");
    expect(html).toContain("Address");
    expect(html).toContain("#323945");
  });
});

describe("Gemini error formatting", () => {
  it("formats raw JSON API errors into readable messages", () => {
    const res = formatGeminiError(
      new Error('429 RESOURCE_EXHAUSTED: {"error":{"message":"Quota exceeded"}}'),
      "Fallback"
    );
    expect(res.status).toBe(429);
    expect(res.message).toContain("quota");
  });
});

describe("Local Zero-API Engines", () => {
  it("parses raw resume text into structured ResumeData locally without API", () => {
    const raw = `
Maya Lin
Staff Software Engineer
maya.lin@example.com | +1 (415) 555-0188 | Seattle, WA | github.com/mayalin

SUMMARY
Distributed systems engineer focused on reliable cloud APIs and developer tools.

EXPERIENCE
Senior Software Engineer | CloudScale Inc | Jan 2021 - Present
• Built event ingestion pipeline processing 40k requests/sec with 99.99% uptime.
• Reduced cold-start latency by 45% across 12 microservices.

EDUCATION
University of Washington
B.S. Computer Science | 2016 - 2020 | GPA 3.85

SKILLS
Languages: TypeScript, Go, Python
Cloud: AWS, Docker, PostgreSQL
`;
    const parsed = parseResumeLocally(raw);
    expect(parsed.basics.fullName).toBe("Maya Lin");
    expect(parsed.basics.email).toBe("maya.lin@example.com");
    expect(parsed.basics.website).toBe("");
    expect(parsed.basics.github).toContain("github.com/mayalin");

    // Ensure gmail.com inside an email is never captured as a fake website
    const gmailParsed = parseResumeLocally(
      "Kankipati Indira\nindirakankipati117@gmail.com | 9642068887 | Visakhapatnam, Andhra Pradesh"
    );
    expect(gmailParsed.basics.email).toBe("indirakankipati117@gmail.com");
    expect(gmailParsed.basics.website).toBe("");
    expect(parsed.experience).toHaveLength(1);
    expect(parsed.experience[0].role).toBe("Senior Software Engineer");
    expect(parsed.experience[0].company).toBe("CloudScale Inc");
    expect(parsed.experience[0].current).toBe(true);
    expect(parsed.experience[0].bullets).toHaveLength(2);
    expect(parsed.education).toHaveLength(1);
    expect(parsed.education[0].gpa).toBe("3.85");
    expect(parsed.skills).toHaveLength(2);
  });

  it("refines design tokens locally from natural-language commands", () => {
    const refined = refineDesignLocally(
      DEFAULT_DESIGN,
      "Dark navy sidebar with contact icons, timeline dots, and serif headings"
    );
    expect(refined.layout).toBe("two-column-left-sidebar");
    expect(isDarkHex(refined.palette.sidebarBackground)).toBe(true);
    expect(isDarkHex(refined.palette.sidebarTextPrimary)).toBe(false);
    expect(refined.header.showContactIcons).toBe(true);
    expect(refined.decorations.entryStyle).toBe("timeline-dots");
    expect(refined.typography.headingFont).toBe("playfair-display");
  });

  it("polishes bullets and summary locally without fabricating metrics", () => {
    const bullets = polishBulletsLocally([
      "Responsible for leading a team of 4 engineers in order to ship v2",
      "Worked on reducing latency by 30%",
    ]);
    expect(bullets[0]).toBe("Led a team of 4 engineers to ship v2.");
    expect(bullets[1]).toContain("30%");
    const summary = polishSummaryLocally("I am a senior designer seeking a challenging role");
    expect(summary).toBe("Senior designer focused on high-impact roles.");
  });
});
