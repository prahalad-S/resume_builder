import {
  AlignmentType,
  BorderStyle,
  Document,
  HeightRule,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TabStopPosition,
  TabStopType,
  TextRun,
  WidthType,
} from "docx";
import type { ResumeData, SectionId } from "@/lib/schemas/resume";
import {
  FONT_CATALOG,
  isDarkHex,
  isTwoColumnLayout,
  type DesignSpec,
} from "@/lib/schemas/design";

function stripHash(hex: string): string {
  return hex.replace(/^#/, "").toUpperCase();
}

function cleanUrl(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

function parsePhotoDataUrl(
  dataUrl?: string | null
): { buffer: Buffer; type: "jpg" | "png" } | null {
  if (!dataUrl || !dataUrl.startsWith("data:image/")) return null;
  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
  if (!match) return null;
  const rawType = match[1].toLowerCase();
  const type = rawType === "png" ? "png" : "jpg";
  return {
    buffer: Buffer.from(match[2], "base64"),
    type,
  };
}

interface ContactEntry {
  kind: "location" | "phone" | "email" | "website" | "linkedin" | "github";
  label: string;
  icon: string;
  text: string;
}

function getContactEntries(basics: ResumeData["basics"]): ContactEntry[] {
  const items: ContactEntry[] = [];
  if (basics.email) items.push({ kind: "email", label: "E-mail", icon: "✉", text: basics.email });
  if (basics.phone) items.push({ kind: "phone", label: "Phone", icon: "☎", text: basics.phone });
  if (basics.location)
    items.push({ kind: "location", label: "Address", icon: "⌖", text: basics.location });
  if (basics.website)
    items.push({
      kind: "website",
      label: "Website",
      icon: "🌐",
      text: cleanUrl(basics.website),
    });
  if (basics.linkedin)
    items.push({
      kind: "linkedin",
      label: "LinkedIn",
      icon: "in",
      text: cleanUrl(basics.linkedin),
    });
  if (basics.github)
    items.push({ kind: "github", label: "GitHub", icon: "⌘", text: cleanUrl(basics.github) });
  return items;
}

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  bottom: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
  right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
} as const;

export async function buildResumeDocxBuffer(
  resume: ResumeData,
  design: DesignSpec,
  photoDataUrl?: string | null
): Promise<Buffer> {
  const headingFont = FONT_CATALOG[design.typography.headingFont]?.wordFamily ?? "Calibri";
  const bodyFont = FONT_CATALOG[design.typography.bodyFont]?.wordFamily ?? "Calibri";
  const pageBg = stripHash(design.palette.background);
  const accentColor = stripHash(design.palette.accent);
  const textPrimary = stripHash(design.palette.textPrimary);
  const textMuted = stripHash(design.palette.textMuted);
  const dividerColor = stripHash(design.palette.divider);
  const sidebarBg = stripHash(design.palette.sidebarBackground);
  const sidebarPrimary = stripHash(design.palette.sidebarTextPrimary);
  const sidebarMuted = stripHash(design.palette.sidebarTextMuted);
  const sidebarAccent = stripHash(design.palette.sidebarAccent);
  const sidebarIsDark = isDarkHex(design.palette.sidebarBackground);

  const bodySize = Math.round(design.typography.bodySizePt * 2);
  const smallSize = Math.max(15, bodySize - 2);
  const pillSize = Math.max(14, bodySize - 3);
  const sectionSize = Math.max(18, bodySize + 1);
  const nameSize = Math.round(design.typography.nameSizePt * 2);

  const spacingScale =
    design.density === "compact" ? 0.78 : design.density === "airy" ? 1.25 : 1;
  const sp = (twips: number) => Math.round(twips * spacingScale);

  const isTwoCol = isTwoColumnLayout(design.layout);
  const isBannerTwoCol = design.layout === "banner-two-column-left";
  const isFullBleedBanner = !isTwoCol && design.header.style === "full-bleed-banner";
  const isSwissDateCol =
    design.layout === "swiss-date-column" || design.decorations.datePlacement === "left-column";

  const pageWidthTwips = design.pageSize === "Letter" ? 12240 : 11906;
  const pageHeightTwips = design.pageSize === "Letter" ? 15840 : 16838;

  // Full-bleed edge-to-edge layout for sidebars & full-bleed banners (padding lives inside cells!)
  const useFullBleedPage = isTwoCol || isFullBleedBanner;
  const outerMarginTwips = useFullBleedPage ? 0 : 720;
  const mainRightTabPos = isTwoCol
    ? Math.round((pageWidthTwips * (100 - design.sidebarWidthPercent)) / 100) - 820
    : isFullBleedBanner
    ? pageWidthTwips - 1360
    : TabStopPosition.MAX;

  const parsedPhoto = design.photo.enabled ? parsePhotoDataUrl(photoDataUrl) : null;
  const contacts = getContactEntries(resume.basics);
  const hiddenSet = new Set(design.sections.hidden);

  const colorsFor = (inSidebar: boolean) => ({
    primary: inSidebar ? sidebarPrimary : textPrimary,
    muted: inSidebar ? sidebarMuted : textMuted,
    accent: inSidebar ? sidebarAccent : accentColor,
    divider: inSidebar && sidebarIsDark ? "475569" : dividerColor,
  });

  /**
   * Mirrors sectionDivider cleanly: thin-line, short accent-bar (24pt accent notch),
   * left-accent notch, or pure typography.
   */
  const makeSectionHeading = (title: string, inSidebar = false): Array<Paragraph | Table> => {
    const c = colorsFor(inSidebar);
    const labelText = design.typography.sectionTitleUppercase ? title.toUpperCase() : title;

    if (design.decorations.sectionDivider === "accent-bar") {
      return [
        new Paragraph({
          spacing: { before: sp(200), after: sp(40) },
          keepNext: true,
          children: [
            new TextRun({
              text: labelText,
              font: headingFont,
              size: sectionSize,
              bold: true,
              color: c.accent,
            }),
          ],
        }),
        // Crisp short 24pt accent bar right underneath heading (matches PDF exactly!)
        new Table({
          width: { size: 460, type: WidthType.DXA },
          borders: {
            ...NO_BORDERS,
            insideHorizontal: NO_BORDERS.top,
            insideVertical: NO_BORDERS.top,
          },
          rows: [
            new TableRow({
              height: { value: 40, rule: HeightRule.EXACT },
              children: [
                new TableCell({
                  width: { size: 460, type: WidthType.DXA },
                  borders: {
                    ...NO_BORDERS,
                    top: { style: BorderStyle.SINGLE, size: 12, color: c.accent },
                  },
                  margins: { top: 0, bottom: 0, left: 0, right: 0 },
                  children: [
                    new Paragraph({
                      spacing: { before: 0, after: sp(70) },
                      children: [new TextRun({ text: "", size: 2 })],
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ];
    }

    return [
      new Paragraph({
        spacing: { before: sp(200), after: sp(85) },
        keepNext: true,
        border:
          design.decorations.sectionDivider === "left-accent"
            ? {
                left: { style: BorderStyle.SINGLE, size: 18, color: c.accent, space: 6 },
              }
            : design.decorations.sectionDivider === "thin-line"
            ? {
                bottom: {
                  style: BorderStyle.SINGLE,
                  size: 4,
                  color: c.divider,
                },
              }
            : undefined,
        children: [
          new TextRun({
            text: labelText,
            font: headingFont,
            size: sectionSize,
            bold: true,
            color: c.accent,
          }),
        ],
      }),
    ];
  };

  /**
   * Uses a single tab stop after the bullet so wrapped lines align cleanly
   * and Microsoft Word never shows blue double-space grammar squiggles.
   */
  const makeBullets = (items: string[], inSidebar = false): Paragraph[] => {
    const c = colorsFor(inSidebar);
    const bulletChar =
      design.decorations.bulletStyle === "dash"
        ? "–"
        : design.decorations.bulletStyle === "none"
        ? ""
        : "•";

    return items
      .filter((b) => b.trim().length > 0)
      .map(
        (b) =>
          new Paragraph({
            spacing: { before: sp(28), after: sp(36) },
            indent: bulletChar ? { left: 240, hanging: 160 } : undefined,
            tabStops: bulletChar ? [{ type: TabStopType.LEFT, position: 240 }] : undefined,
            children: [
              ...(bulletChar
                ? [
                    new TextRun({
                      text: `${bulletChar}\t`,
                      font: bodyFont,
                      size: bodySize,
                      color: c.accent,
                      bold: true,
                    }),
                  ]
                : []),
              new TextRun({
                text: b.trim(),
                font: bodyFont,
                size: bodySize,
                color: c.primary,
              }),
            ],
          })
      );
  };

  const makeRightTabbedHeader = (
    leftRuns: TextRun[],
    rightText: string,
    inSidebar: boolean
  ): Paragraph => {
    const c = colorsFor(inSidebar);
    const useRightTab =
      !inSidebar &&
      rightText.length > 0 &&
      design.decorations.datePlacement !== "below-title";

    return new Paragraph({
      spacing: { before: sp(100), after: sp(26) },
      keepNext: true,
      tabStops: useRightTab
        ? [{ type: TabStopType.RIGHT, position: mainRightTabPos }]
        : undefined,
      border:
        !inSidebar && design.decorations.entryStyle === "left-rule"
          ? { left: { style: BorderStyle.SINGLE, size: 10, color: c.divider, space: 6 } }
          : undefined,
      children: [
        ...leftRuns,
        ...(useRightTab
          ? [
              new TextRun({
                text: `\t${rightText}`,
                font: bodyFont,
                size: smallSize,
                color: c.muted,
              }),
            ]
          : []),
      ],
    });
  };

  const makeSwissRowTable = (
    rows: Array<{ date: string; rightBlocks: Paragraph[] }>
  ): Table => {
    return new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        ...NO_BORDERS,
        insideHorizontal: NO_BORDERS.top,
        insideVertical: NO_BORDERS.top,
      },
      rows: rows.map(
        (r) =>
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 18, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 60, bottom: 60, left: 0, right: 120 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: r.date,
                        font: bodyFont,
                        size: smallSize,
                        bold: design.decorations.entryStyle === "timeline-diamonds",
                        color:
                          design.decorations.entryStyle === "timeline-diamonds"
                            ? textPrimary
                            : textMuted,
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 82, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
                margins: { top: 40, bottom: 70, left: 80, right: 0 },
                children: r.rightBlocks,
              }),
            ],
          })
      ),
    });
  };

  const renderSkillsBlocks = (inSidebar: boolean): Array<Paragraph | Table> => {
    const c = colorsFor(inSidebar);
    const skillStyle = design.decorations.skillStyle;
    const out: Array<Paragraph | Table> = [];

    if (skillStyle === "pills" || skillStyle === "accent-pills") {
      const accentPill = skillStyle === "accent-pills";
      const pillFill = accentPill
        ? c.accent
        : inSidebar && sidebarIsDark
        ? "334155"
        : inSidebar
        ? "FFFFFF"
        : sidebarBg;
      const pillTextColor = accentPill
        ? isDarkHex(`#${c.accent}`)
          ? "FFFFFF"
          : "111827"
        : c.primary;

      for (const group of design.sections.hidden.includes("skills") ? [] : resume.skills) {
        if (group.category) {
          out.push(
            new Paragraph({
              spacing: { before: sp(50), after: sp(45) },
              keepNext: true,
              children: [
                new TextRun({
                  text: group.category,
                  font: bodyFont,
                  size: Math.max(16, bodySize - 1),
                  bold: true,
                  color: c.primary,
                }),
              ],
            })
          );
        }

        // Render distinct shaded pill badges separated by clean space, with generous line height
        const runs: TextRun[] = [];
        group.items.forEach((skill, idx) => {
          runs.push(
            new TextRun({
              text: `\u00A0\u00A0${skill}\u00A0\u00A0`,
              font: bodyFont,
              size: pillSize,
              color: pillTextColor,
              shading: {
                type: ShadingType.CLEAR,
                color: "auto",
                fill: pillFill,
              },
            })
          );
          if (idx < group.items.length - 1) {
            runs.push(
              new TextRun({
                text: "  ",
                font: bodyFont,
                size: pillSize,
              })
            );
          }
        });

        out.push(
          new Paragraph({
            spacing: { before: sp(20), after: sp(75), line: 380 },
            children: runs,
          })
        );
      }
      return out;
    }

    if (skillStyle === "bullet-list") {
      const flat = resume.skills.flatMap((g) =>
        resume.skills.length > 1 && g.category
          ? [`${g.category}: ${g.items.join(", ")}`]
          : g.items
      );
      return makeBullets(flat, inSidebar);
    }

    if (skillStyle === "clean-list" || skillStyle === "two-col-list") {
      for (const group of resume.skills) {
        if (group.category) {
          out.push(
            new Paragraph({
              spacing: { before: sp(45), after: sp(20) },
              keepNext: true,
              children: [
                new TextRun({
                  text: group.category,
                  font: bodyFont,
                  size: bodySize,
                  bold: true,
                  color: c.primary,
                }),
              ],
            })
          );
        }
        out.push(
          new Paragraph({
            spacing: { after: sp(55) },
            children: [
              new TextRun({
                text: group.items.join("  ·  "),
                font: bodyFont,
                size: smallSize,
                color: c.muted,
              }),
            ],
          })
        );
      }
      return out;
    }

    // Default: inline-comma
    for (const group of resume.skills) {
      out.push(
        new Paragraph({
          spacing: { before: sp(35), after: sp(40) },
          children: [
            ...(group.category
              ? [
                  new TextRun({
                    text: `${group.category}: `,
                    font: bodyFont,
                    size: bodySize,
                    bold: true,
                    color: c.primary,
                  }),
                ]
              : []),
            new TextRun({
              text: group.items.join(", "),
              font: bodyFont,
              size: bodySize,
              color: inSidebar ? c.muted : c.primary,
            }),
          ],
        })
      );
    }
    return out;
  };

  const renderSectionBlocks = (
    sectionId: SectionId,
    inSidebar = false
  ): Array<Paragraph | Table> => {
    if (hiddenSet.has(sectionId)) return [];
    const c = colorsFor(inSidebar);
    const blocks: Array<Paragraph | Table> = [];

    switch (sectionId) {
      case "summary": {
        if (!resume.basics.summary.trim()) return [];
        if (!design.decorations.hideSummaryTitle) {
          blocks.push(...makeSectionHeading(resume.sectionTitles.summary || "Summary", inSidebar));
        }
        blocks.push(
          new Paragraph({
            spacing: { before: design.decorations.hideSummaryTitle ? sp(100) : 0, after: sp(80) },
            children: [
              new TextRun({
                text: resume.basics.summary,
                font: bodyFont,
                size: bodySize,
                color: c.primary,
              }),
            ],
          })
        );
        return blocks;
      }

      case "experience": {
        if (resume.experience.length === 0) return [];
        blocks.push(
          ...makeSectionHeading(resume.sectionTitles.experience || "Experience", inSidebar)
        );

        if (!inSidebar && isSwissDateCol) {
          blocks.push(
            makeSwissRowTable(
              resume.experience.map((exp) => {
                const dateText = [exp.startDate, exp.current ? "Present" : exp.endDate]
                  .filter(Boolean)
                  .join(" – ");
                const companyLoc = [exp.company, exp.location].filter(Boolean).join(", ");
                return {
                  date: dateText,
                  rightBlocks: [
                    new Paragraph({
                      spacing: { after: sp(16) },
                      children: [
                        new TextRun({
                          text: exp.role || "Role",
                          font: headingFont,
                          size: bodySize + 1,
                          bold: true,
                          color: c.primary,
                        }),
                        ...(!design.decorations.subtitleItalic && exp.company
                          ? [
                              new TextRun({
                                text: ` · ${exp.company}`,
                                font: bodyFont,
                                size: bodySize,
                                color: c.muted,
                              }),
                            ]
                          : []),
                      ],
                    }),
                    ...(design.decorations.subtitleItalic && companyLoc
                      ? [
                          new Paragraph({
                            spacing: { after: sp(24) },
                            children: [
                              new TextRun({
                                text: companyLoc,
                                font: bodyFont,
                                size: smallSize,
                                italics: true,
                                color: c.muted,
                              }),
                            ],
                          }),
                        ]
                      : []),
                    ...makeBullets(exp.bullets, false),
                  ],
                };
              })
            )
          );
          return blocks;
        }

        for (const exp of resume.experience) {
          const dateText = [exp.startDate, exp.current ? "Present" : exp.endDate]
            .filter(Boolean)
            .join(" – ");
          const meta = [dateText, exp.location].filter(Boolean).join(" · ");

          blocks.push(
            makeRightTabbedHeader(
              [
                new TextRun({
                  text: exp.role || "Role",
                  font: headingFont,
                  size: bodySize + 1,
                  bold: true,
                  color: c.primary,
                }),
                ...(exp.company
                  ? [
                      new TextRun({
                        text: ` · ${exp.company}`,
                        font: bodyFont,
                        size: bodySize,
                        color: c.muted,
                      }),
                    ]
                  : []),
              ],
              meta,
              inSidebar
            )
          );

          if ((inSidebar || design.decorations.datePlacement === "below-title") && meta) {
            blocks.push(
              new Paragraph({
                spacing: { after: sp(30) },
                children: [
                  new TextRun({ text: meta, font: bodyFont, size: smallSize, color: c.muted }),
                ],
              })
            );
          }
          blocks.push(...makeBullets(exp.bullets, inSidebar));
        }
        return blocks;
      }

      case "projects": {
        if (resume.projects.length === 0) return [];
        blocks.push(...makeSectionHeading(resume.sectionTitles.projects || "Projects", inSidebar));
        for (const proj of resume.projects) {
          const meta = [proj.date, proj.url ? cleanUrl(proj.url) : ""].filter(Boolean).join(" · ");
          blocks.push(
            makeRightTabbedHeader(
              [
                new TextRun({
                  text: proj.name || "Project",
                  font: headingFont,
                  size: bodySize + 1,
                  bold: true,
                  color: c.primary,
                }),
                ...(proj.role
                  ? [
                      new TextRun({
                        text: ` · ${proj.role}`,
                        font: bodyFont,
                        size: bodySize,
                        color: c.muted,
                      }),
                    ]
                  : []),
              ],
              meta,
              inSidebar
            )
          );
          if (proj.technologies.length > 0) {
            blocks.push(
              new Paragraph({
                spacing: { after: sp(28) },
                children: [
                  new TextRun({
                    text: proj.technologies.join(" · "),
                    font: bodyFont,
                    size: smallSize,
                    italics: true,
                    color: c.muted,
                  }),
                ],
              })
            );
          }
          blocks.push(...makeBullets(proj.bullets, inSidebar));
        }
        return blocks;
      }

      case "education": {
        if (resume.education.length === 0) return [];
        blocks.push(
          ...makeSectionHeading(resume.sectionTitles.education || "Education", inSidebar)
        );
        for (const edu of resume.education) {
          const degreeLine = [edu.degree, edu.field].filter(Boolean).join(" in ");
          const dateLine = [edu.startDate, edu.endDate].filter(Boolean).join(" – ");
          blocks.push(
            makeRightTabbedHeader(
              [
                new TextRun({
                  text: edu.institution || "Institution",
                  font: headingFont,
                  size: bodySize + 1,
                  bold: true,
                  color: c.primary,
                }),
              ],
              inSidebar ? "" : dateLine,
              inSidebar
            )
          );
          const sub = [
            degreeLine,
            edu.gpa ? `GPA ${edu.gpa}` : "",
            inSidebar ? dateLine : edu.location,
          ]
            .filter(Boolean)
            .join(" · ");
          if (sub) {
            blocks.push(
              new Paragraph({
                spacing: { after: sp(30) },
                children: [
                  new TextRun({
                    text: sub,
                    font: bodyFont,
                    size: bodySize,
                    italics: design.decorations.subtitleItalic,
                    color: c.muted,
                  }),
                ],
              })
            );
          }
          blocks.push(...makeBullets(edu.highlights, inSidebar));
        }
        return blocks;
      }

      case "skills": {
        if (resume.skills.length === 0) return [];
        blocks.push(...makeSectionHeading(resume.sectionTitles.skills || "Skills", inSidebar));
        blocks.push(...renderSkillsBlocks(inSidebar));
        return blocks;
      }

      case "certifications": {
        if (resume.certifications.length === 0) return [];
        blocks.push(
          ...makeSectionHeading(
            resume.sectionTitles.certifications || "Certifications",
            inSidebar
          )
        );
        for (const cert of resume.certifications) {
          blocks.push(
            new Paragraph({
              spacing: { before: sp(35), after: sp(32) },
              children: [
                new TextRun({
                  text: cert.name,
                  font: bodyFont,
                  size: bodySize,
                  bold: true,
                  color: c.primary,
                }),
                ...(cert.issuer
                  ? [
                      new TextRun({
                        text: ` — ${cert.issuer}`,
                        font: bodyFont,
                        size: bodySize,
                        color: c.muted,
                      }),
                    ]
                  : []),
                ...(cert.date
                  ? [
                      new TextRun({
                        text: ` (${cert.date})`,
                        font: bodyFont,
                        size: smallSize,
                        color: c.muted,
                      }),
                    ]
                  : []),
              ],
            })
          );
        }
        return blocks;
      }

      case "languages": {
        if (resume.languages.length === 0) return [];
        blocks.push(
          ...makeSectionHeading(resume.sectionTitles.languages || "Languages", inSidebar)
        );
        if (inSidebar) {
          for (const lang of resume.languages) {
            blocks.push(
              new Paragraph({
                spacing: { after: sp(32) },
                children: [
                  new TextRun({
                    text: lang.name,
                    font: bodyFont,
                    size: bodySize,
                    bold: true,
                    color: c.primary,
                  }),
                  ...(lang.proficiency
                    ? [
                        new TextRun({
                          text: ` — ${lang.proficiency}`,
                          font: bodyFont,
                          size: bodySize,
                          color: c.muted,
                        }),
                      ]
                    : []),
                ],
              })
            );
          }
        } else {
          blocks.push(
            new Paragraph({
              spacing: { after: sp(40) },
              children: resume.languages.flatMap((lang, idx) => [
                new TextRun({
                  text: lang.name,
                  font: bodyFont,
                  size: bodySize,
                  bold: true,
                  color: c.primary,
                }),
                ...(lang.proficiency
                  ? [
                      new TextRun({
                        text: ` (${lang.proficiency})`,
                        font: bodyFont,
                        size: bodySize,
                        color: c.muted,
                      }),
                    ]
                  : []),
                ...(idx < resume.languages.length - 1
                  ? [
                      new TextRun({
                        text: "  •  ",
                        font: bodyFont,
                        size: bodySize,
                        color: c.divider,
                      }),
                    ]
                  : []),
              ]),
            })
          );
        }
        return blocks;
      }

      case "custom": {
        if (resume.customSections.length === 0) return [];
        for (const sec of resume.customSections) {
          blocks.push(...makeSectionHeading(sec.title || "Additional", inSidebar));
          for (const item of sec.items) {
            blocks.push(
              makeRightTabbedHeader(
                [
                  new TextRun({
                    text: item.heading,
                    font: headingFont,
                    size: bodySize + 1,
                    bold: true,
                    color: c.primary,
                  }),
                  ...(item.subheading
                    ? [
                        new TextRun({
                          text: ` · ${item.subheading}`,
                          font: bodyFont,
                          size: bodySize,
                          color: c.muted,
                        }),
                      ]
                    : []),
                ],
                item.date,
                inSidebar
              )
            );
            blocks.push(...makeBullets(item.details, inSidebar));
          }
        }
        return blocks;
      }

      default:
        return [];
    }
  };

  const makePhotoRun = () => {
    if (!parsedPhoto) return null;
    const px = Math.min(96, Math.max(60, design.photo.sizePx));
    return new ImageRun({
      data: parsedPhoto.buffer,
      type: parsedPhoto.type,
      transformation: { width: px, height: px },
    });
  };

  let children: Array<Paragraph | Table> = [];

  if (isBannerTwoCol) {
    const bannerFill = stripHash(
      design.palette.headerBackground !== "#FFFFFF"
        ? design.palette.headerBackground
        : design.palette.accent
    );
    const bannerTextHex = isDarkHex(`#${bannerFill}`)
      ? "FFFFFF"
      : stripHash(design.palette.headerText);
    const photoRun = makePhotoRun();

    const bannerTextParagraphs: Paragraph[] = [
      new Paragraph({
        spacing: { after: sp(40) },
        children: [
          new TextRun({
            text: resume.basics.fullName || "Your Name",
            font: headingFont,
            size: nameSize,
            bold: true,
            color: bannerTextHex,
          }),
        ],
      }),
      ...(resume.basics.headline
        ? [
            new Paragraph({
              spacing: { after: sp(65) },
              children: [
                new TextRun({
                  text: resume.basics.headline,
                  font: bodyFont,
                  size: bodySize + 3,
                  color: bannerTextHex,
                }),
              ],
            }),
          ]
        : []),
      ...(contacts.length > 0
        ? [
            new Paragraph({
              children: [
                new TextRun({
                  text: contacts.map((c) => c.text).join("  •  "),
                  font: bodyFont,
                  size: smallSize,
                  color: bannerTextHex,
                }),
              ],
            }),
          ]
        : []),
    ];

    const bannerCells = photoRun
      ? [
          new TableCell({
            width: { size: 82, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: bannerFill },
            margins: { top: 340, bottom: 320, left: 480, right: 200 },
            borders: NO_BORDERS,
            children: bannerTextParagraphs,
          }),
          new TableCell({
            width: { size: 18, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: bannerFill },
            margins: { top: 280, bottom: 280, left: 100, right: 420 },
            borders: NO_BORDERS,
            children: [
              new Paragraph({ alignment: AlignmentType.RIGHT, children: [photoRun] }),
            ],
          }),
        ]
      : [
          new TableCell({
            width: { size: 100, type: WidthType.PERCENTAGE },
            shading: { type: ShadingType.CLEAR, color: "auto", fill: bannerFill },
            margins: { top: 340, bottom: 320, left: 480, right: 480 },
            borders: NO_BORDERS,
            children: bannerTextParagraphs,
          }),
        ];

    const sidebarChildren: Array<Paragraph | Table> = [];
    for (const secId of design.sections.sidebar) {
      sidebarChildren.push(...renderSectionBlocks(secId, true));
    }
    const mainChildren: Array<Paragraph | Table> = [];
    for (const secId of design.sections.main) {
      mainChildren.push(...renderSectionBlocks(secId, false));
    }

    children = [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          ...NO_BORDERS,
          insideHorizontal: NO_BORDERS.top,
          insideVertical: NO_BORDERS.top,
        },
        rows: [new TableRow({ children: bannerCells })],
      }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          ...NO_BORDERS,
          insideHorizontal: NO_BORDERS.top,
          insideVertical: sidebarIsDark
            ? NO_BORDERS.top
            : { style: BorderStyle.SINGLE, size: 4, color: dividerColor },
        },
        rows: [
          new TableRow({
            height: { value: pageHeightTwips - 2400, rule: HeightRule.ATLEAST },
            children: [
              new TableCell({
                width: { size: design.sidebarWidthPercent, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, color: "auto", fill: sidebarBg },
                margins: { top: 300, bottom: 360, left: 360, right: 280 },
                borders: NO_BORDERS,
                children:
                  sidebarChildren.length > 0 ? sidebarChildren : [new Paragraph({ text: "" })],
              }),
              new TableCell({
                width: { size: 100 - design.sidebarWidthPercent, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.CLEAR, color: "auto", fill: pageBg },
                margins: { top: 300, bottom: 360, left: 420, right: 420 },
                borders: NO_BORDERS,
                children: mainChildren.length > 0 ? mainChildren : [new Paragraph({ text: "" })],
              }),
            ],
          }),
        ],
      }),
    ];
  } else if (isTwoCol) {
    const photoRun = makePhotoRun();
    const sidebarChildren: Array<Paragraph | Table> = [];

    if (photoRun && design.photo.placement === "sidebar-top") {
      sidebarChildren.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: sp(140) },
          children: [photoRun],
        })
      );
    }

    sidebarChildren.push(...makeSectionHeading("Contact", true));
    for (const c of contacts) {
      sidebarChildren.push(
        new Paragraph({
          spacing: { after: sp(48) },
          children: [
            ...(design.header.showContactIcons
              ? [
                  new TextRun({
                    text: `${c.icon} `,
                    font: bodyFont,
                    size: smallSize,
                    color: sidebarAccent,
                  }),
                ]
              : []),
            new TextRun({
              text: c.text,
              font: bodyFont,
              size: smallSize,
              color: sidebarMuted,
            }),
          ],
        })
      );
    }

    for (const secId of design.sections.sidebar) {
      sidebarChildren.push(...renderSectionBlocks(secId, true));
    }

    const mainChildren: Array<Paragraph | Table> = [
      new Paragraph({
        spacing: { after: sp(40) },
        children: [
          new TextRun({
            text: resume.basics.fullName || "Your Name",
            font: headingFont,
            size: nameSize,
            bold: true,
            color: textPrimary,
          }),
        ],
      }),
      ...(resume.basics.headline
        ? [
            new Paragraph({
              spacing: { after: sp(120) },
              border:
                design.header.style === "bottom-border"
                  ? {
                      bottom: { style: BorderStyle.SINGLE, size: 6, color: dividerColor },
                    }
                  : undefined,
              children: [
                new TextRun({
                  text: resume.basics.headline,
                  font: bodyFont,
                  size: bodySize + 3,
                  color: accentColor,
                }),
              ],
            }),
          ]
        : []),
    ];

    for (const secId of design.sections.main) {
      mainChildren.push(...renderSectionBlocks(secId, false));
    }

    const sidebarPct = design.sidebarWidthPercent;
    const mainPct = 100 - sidebarPct;

    const sidebarCell = new TableCell({
      width: { size: sidebarPct, type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, color: "auto", fill: sidebarBg },
      margins: { top: 440, bottom: 440, left: 340, right: 280 },
      borders: NO_BORDERS,
      children: sidebarChildren,
    });

    const mainCell = new TableCell({
      width: { size: mainPct, type: WidthType.PERCENTAGE },
      shading: { type: ShadingType.CLEAR, color: "auto", fill: pageBg },
      margins: { top: 440, bottom: 440, left: 440, right: 420 },
      borders: NO_BORDERS,
      children: mainChildren,
    });

    const rowCells =
      design.layout === "two-column-right-sidebar"
        ? [mainCell, sidebarCell]
        : [sidebarCell, mainCell];

    children = [
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          ...NO_BORDERS,
          insideHorizontal: NO_BORDERS.top,
          insideVertical: sidebarIsDark
            ? NO_BORDERS.top
            : { style: BorderStyle.SINGLE, size: 4, color: dividerColor },
        },
        rows: [
          new TableRow({
            height: { value: pageHeightTwips, rule: HeightRule.ATLEAST },
            children: rowCells,
          }),
        ],
      }),
    ];
  } else {
    const isTinted = design.header.style === "tinted-band" || isFullBleedBanner;
    const isLabeledContacts = design.header.contactStyle === "labeled-stacked";
    const headerFill = stripHash(design.palette.headerBackground);
    const nameColor = isTinted ? stripHash(design.palette.headerText) : textPrimary;
    const subColor = isTinted ? stripHash(design.palette.headerText) : accentColor;
    const contactColor = isTinted ? stripHash(design.palette.headerText) : textMuted;
    const align =
      design.header.alignment === "center" ? AlignmentType.CENTER : AlignmentType.LEFT;
    const photoRun = makePhotoRun();

    const contactParagraphs: Paragraph[] = isLabeledContacts
      ? contacts.map(
          (c) =>
            new Paragraph({
              alignment: align,
              spacing: { after: sp(24) },
              children: [
                new TextRun({
                  text: `${c.label} `,
                  font: bodyFont,
                  size: smallSize,
                  bold: true,
                  color: contactColor,
                }),
                new TextRun({
                  text: c.text,
                  font: bodyFont,
                  size: smallSize,
                  color: contactColor,
                }),
              ],
            })
        )
      : contacts.length > 0
      ? [
          new Paragraph({
            alignment: align,
            spacing: { after: isTinted ? sp(20) : sp(120) },
            border:
              design.header.style === "bottom-border"
                ? {
                    bottom: { style: BorderStyle.SINGLE, size: 6, color: dividerColor },
                  }
                : undefined,
            children: [
              new TextRun({
                text: contacts
                  .map((c) => (design.header.showContactIcons ? `${c.icon} ${c.text}` : c.text))
                  .join(design.header.contactStyle === "inline-pipes" ? " | " : " • "),
                font: bodyFont,
                size: smallSize,
                color: contactColor,
              }),
            ],
          }),
        ]
      : [];

    const nameBlock: Paragraph[] = [
      new Paragraph({
        alignment: align,
        spacing: { after: sp(40) },
        children: [
          new TextRun({
            text: resume.basics.fullName || "Your Name",
            font: headingFont,
            size: nameSize,
            bold: true,
            color: nameColor,
          }),
        ],
      }),
      ...(resume.basics.headline
        ? [
            new Paragraph({
              alignment: align,
              spacing: { after: sp(70) },
              children: [
                new TextRun({
                  text: resume.basics.headline,
                  font: bodyFont,
                  size: bodySize + 3,
                  color: subColor,
                }),
              ],
            }),
          ]
        : []),
      ...contactParagraphs,
    ];

    const bodyBlocks: Array<Paragraph | Table> = [];
    for (const secId of design.sections.main) {
      bodyBlocks.push(...renderSectionBlocks(secId, false));
    }

    if (isTinted) {
      const bannerTable = new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          ...NO_BORDERS,
          insideHorizontal: NO_BORDERS.top,
          insideVertical: NO_BORDERS.top,
        },
        rows: [
          new TableRow({
            children: photoRun
              ? [
                  new TableCell({
                    width: { size: 82, type: WidthType.PERCENTAGE },
                    shading: { type: ShadingType.CLEAR, color: "auto", fill: headerFill },
                    margins: {
                      top: isFullBleedBanner ? 380 : 220,
                      bottom: isFullBleedBanner ? 340 : 220,
                      left: isFullBleedBanner ? 640 : 260,
                      right: 160,
                    },
                    borders: NO_BORDERS,
                    children: nameBlock,
                  }),
                  new TableCell({
                    width: { size: 18, type: WidthType.PERCENTAGE },
                    shading: { type: ShadingType.CLEAR, color: "auto", fill: headerFill },
                    margins: {
                      top: isFullBleedBanner ? 340 : 200,
                      bottom: isFullBleedBanner ? 300 : 200,
                      left: 100,
                      right: isFullBleedBanner ? 640 : 240,
                    },
                    borders: NO_BORDERS,
                    children: [
                      new Paragraph({ alignment: AlignmentType.RIGHT, children: [photoRun] }),
                    ],
                  }),
                ]
              : [
                  new TableCell({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    shading: { type: ShadingType.CLEAR, color: "auto", fill: headerFill },
                    margins: {
                      top: isFullBleedBanner ? 380 : 220,
                      bottom: isFullBleedBanner ? 340 : 220,
                      left: isFullBleedBanner ? 640 : 260,
                      right: isFullBleedBanner ? 640 : 260,
                    },
                    borders: NO_BORDERS,
                    children: nameBlock,
                  }),
                ],
          }),
        ],
      });

      children.push(bannerTable);

      if (isFullBleedBanner) {
        // Wrap single-column body in a cleanly padded borderless cell below full-bleed banner
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              ...NO_BORDERS,
              insideHorizontal: NO_BORDERS.top,
              insideVertical: NO_BORDERS.top,
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    margins: { top: 280, bottom: 420, left: 640, right: 640 },
                    borders: NO_BORDERS,
                    children: bodyBlocks.length > 0 ? bodyBlocks : [new Paragraph({ text: "" })],
                  }),
                ],
              }),
            ],
          })
        );
      } else {
        children.push(...bodyBlocks);
      }
    } else if (photoRun && design.header.alignment !== "center") {
      const photoCell = new TableCell({
        width: { size: 18, type: WidthType.PERCENTAGE },
        borders: NO_BORDERS,
        children: [
          new Paragraph({
            alignment:
              design.photo.placement === "header-left"
                ? AlignmentType.LEFT
                : AlignmentType.RIGHT,
            children: [photoRun],
          }),
        ],
      });
      const textCell = new TableCell({
        width: { size: 82, type: WidthType.PERCENTAGE },
        borders: NO_BORDERS,
        children: nameBlock,
      });

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          borders: {
            ...NO_BORDERS,
            insideHorizontal: NO_BORDERS.top,
            insideVertical: NO_BORDERS.top,
          },
          rows: [
            new TableRow({
              children:
                design.photo.placement === "header-left"
                  ? [photoCell, textCell]
                  : [textCell, photoCell],
            }),
          ],
        })
      );
      children.push(...bodyBlocks);
    } else {
      if (photoRun) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: sp(100) },
            children: [photoRun],
          })
        );
      }
      children.push(...nameBlock, ...bodyBlocks);
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: {
              width: pageWidthTwips,
              height: pageHeightTwips,
            },
            margin: {
              top: outerMarginTwips,
              bottom: outerMarginTwips,
              left: outerMarginTwips,
              right: outerMarginTwips,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBuffer(doc);
}
