import type { ResumeData, SectionId } from "@/lib/schemas/resume";
import {
  FONT_CATALOG,
  GOOGLE_FONTS_HREF,
  isDarkHex,
  isTwoColumnLayout,
  type DesignSpec,
} from "@/lib/schemas/design";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function cleanUrl(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

type ContactKind = "location" | "phone" | "email" | "website" | "linkedin" | "github";

function getContactItems(
  basics: ResumeData["basics"]
): Array<{ kind: ContactKind; label: string; text: string }> {
  const items: Array<{ kind: ContactKind; label: string; text: string }> = [];
  if (basics.location) items.push({ kind: "location", label: "Address", text: basics.location });
  if (basics.phone) items.push({ kind: "phone", label: "Phone", text: basics.phone });
  if (basics.email) items.push({ kind: "email", label: "E-mail", text: basics.email });
  if (basics.website)
    items.push({ kind: "website", label: "Website", text: cleanUrl(basics.website) });
  if (basics.linkedin)
    items.push({ kind: "linkedin", label: "LinkedIn", text: cleanUrl(basics.linkedin) });
  if (basics.github)
    items.push({ kind: "github", label: "GitHub", text: cleanUrl(basics.github) });
  return items;
}

function contactIconSvg(kind: ContactKind, color: string): string {
  const open = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="${esc(color)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;display:inline-block;">`;
  switch (kind) {
    case "email":
      return `${open}<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>`;
    case "phone":
      return `${open}<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>`;
    case "location":
      return `${open}<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;
    case "linkedin":
      return `${open}<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></svg>`;
    case "github":
      return `${open}<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/></svg>`;
    default:
      return `${open}<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`;
  }
}

function sectionBadgeSvg(sectionId: SectionId | "contact", color: string): string {
  const open = `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="${esc(color)}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;">`;
  switch (sectionId) {
    case "experience":
      return `${open}<rect width="20" height="14" x="2" y="7" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`;
    case "education":
      return `${open}<path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>`;
    case "skills":
      return `${open}<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>`;
    case "projects":
      return `${open}<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M12 12l8-4.5M12 12v9M12 12 4 7.5"/></svg>`;
    case "certifications":
      return `${open}<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/></svg>`;
    case "languages":
      return `${open}<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>`;
    default:
      return `${open}<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>`;
  }
}

const DENSITY_TOKENS = {
  compact: {
    pageMarginY: 26,
    pagePaddingX: "38px",
    sidebarPaddingX: "22px",
    mainPaddingX: "32px",
    bannerPadding: "22px 38px",
    sectionGap: "13px",
    itemGap: "8px",
    lineHeight: 1.36,
  },
  balanced: {
    pageMarginY: 32,
    pagePaddingX: "46px",
    sidebarPaddingX: "26px",
    mainPaddingX: "38px",
    bannerPadding: "26px 46px",
    sectionGap: "19px",
    itemGap: "12px",
    lineHeight: 1.46,
  },
  airy: {
    pageMarginY: 40,
    pagePaddingX: "52px",
    sidebarPaddingX: "30px",
    mainPaddingX: "44px",
    bannerPadding: "32px 52px",
    sectionGap: "25px",
    itemGap: "15px",
    lineHeight: 1.56,
  },
} as const;

export function buildPrintableResumeHtml(
  resume: ResumeData,
  design: DesignSpec,
  photoDataUrl?: string | null
): string {
  const { palette, typography, header, photo, decorations, density, layout, pageSize } = design;
  const space = DENSITY_TOKENS[density];
  const headingFont = FONT_CATALOG[typography.headingFont]?.cssFamily ?? FONT_CATALOG.inter.cssFamily;
  const bodyFont = FONT_CATALOG[typography.bodyFont]?.cssFamily ?? FONT_CATALOG.inter.cssFamily;
  const isTwoCol = isTwoColumnLayout(layout);
  const isBannerTwoCol = layout === "banner-two-column-left";
  const isSwissDateCol =
    layout === "swiss-date-column" || decorations.datePlacement === "left-column";
  const isFullBleedBanner = !isTwoCol && header.style === "full-bleed-banner";
  const sidebarIsDark = isDarkHex(palette.sidebarBackground);
  const sidebarOnRight = layout === "two-column-right-sidebar";
  const hasSectionBadge = !isTwoCol && decorations.sectionIconStyle !== "none";
  const hasTimelineRail =
    !isTwoCol &&
    (decorations.entryStyle === "timeline-diamonds" || decorations.entryStyle === "timeline-dots");

  const showPhoto = Boolean(photo.enabled && photoDataUrl && photoDataUrl.startsWith("data:image/"));
  const contacts = getContactItems(resume.basics);
  const hiddenSet = new Set(design.sections.hidden);

  const photoRadius =
    photo.shape === "circle" ? "9999px" : photo.shape === "rounded" ? "10px" : "2px";
  const tracking =
    typography.sectionTitleTracking === "wide"
      ? "0.12em"
      : typography.sectionTitleTracking === "tight"
      ? "0.01em"
      : "0.06em";

  const colorsFor = (inSidebar: boolean) => ({
    primary: inSidebar ? palette.sidebarTextPrimary : palette.textPrimary,
    muted: inSidebar ? palette.sidebarTextMuted : palette.textMuted,
    accent: inSidebar ? palette.sidebarAccent : palette.accent,
    divider: inSidebar && sidebarIsDark ? "rgba(255,255,255,0.18)" : palette.divider,
  });

  const renderPhoto = (inSidebar = false) => {
    if (!showPhoto || !photoDataUrl) return "";
    const c = colorsFor(inSidebar);
    const border = photo.border ? `2px solid ${c.accent}` : `1px solid ${c.divider}`;
    const bg = inSidebar ? "rgba(255,255,255,0.08)" : palette.sidebarBackground;
    return `<div style="width:${photo.sizePx}px;height:${photo.sizePx}px;border-radius:${photoRadius};overflow:hidden;flex-shrink:0;border:${border};background:${bg};">
      <img src="${esc(photoDataUrl)}" alt="${esc(resume.basics.fullName || "Profile")}" style="width:100%;height:100%;object-fit:cover;display:block;" />
    </div>`;
  };

  const renderSectionBadge = (sectionId: SectionId | "contact", bgColor: string) => {
    const iconColor = isDarkHex(bgColor) ? "#FFFFFF" : "#111827";
    const isDiamond = decorations.sectionIconStyle === "diamond";
    const isCircle = decorations.sectionIconStyle === "circle";
    const size = isDiamond ? "20px" : "24px";
    const radius = isCircle ? "9999px" : isDiamond ? "2.5px" : "4px";
    const rot = isDiamond ? "transform:rotate(45deg);" : "";
    const unrot = isDiamond ? "transform:rotate(-45deg);" : "";
    return `<div style="width:26px;height:26px;display:flex;align-items:center;justify-content:center;flex-shrink:0;position:relative;z-index:2;">
      <div style="width:${size};height:${size};background:${bgColor};border-radius:${radius};${rot}display:flex;align-items:center;justify-content:center;">
        <div style="${unrot}">${sectionBadgeSvg(sectionId, iconColor)}</div>
      </div>
    </div>`;
  };

  const renderSectionTitle = (
    title: string,
    sectionId: SectionId | "contact",
    inSidebar = false
  ) => {
    const c = colorsFor(inSidebar);
    const showBadge = !inSidebar && decorations.sectionIconStyle !== "none";
    const titleSize = Math.max(9.5, typography.bodySizePt * (showBadge ? 1.24 : 0.96)).toFixed(2);
    const upper = typography.sectionTitleUppercase ? "uppercase" : "none";
    const base = `font-family:${headingFont};font-size:${titleSize}pt;font-weight:700;text-transform:${upper};letter-spacing:${tracking};color:${showBadge ? c.primary : c.accent};margin:0;display:flex;align-items:center;gap:${showBadge ? "12px" : "8px"};`;
    const inner = `${showBadge ? renderSectionBadge(sectionId, c.accent) : ""}<span>${esc(title)}</span>`;

    if (decorations.sectionDivider === "thin-line") {
      return `<div class="section-heading" style="${base}border-bottom:1px solid ${c.divider};padding-bottom:4px;margin-bottom:${showBadge ? "10px" : "8px"};">${inner}</div>`;
    }
    if (decorations.sectionDivider === "accent-bar") {
      return `<div class="section-heading" style="margin-bottom:9px;">
        <div style="${base}margin-bottom:4px;">${inner}</div>
        <div style="width:26px;height:2px;background:${c.accent};border-radius:2px;"></div>
      </div>`;
    }
    if (decorations.sectionDivider === "left-accent") {
      return `<div class="section-heading" style="${base}border-left:3px solid ${c.accent};padding-left:8px;margin-bottom:8px;">${inner}</div>`;
    }
    return `<div class="section-heading" style="${base}margin-bottom:${showBadge ? "10px" : "8px"};">${inner}</div>`;
  };

  const renderBullets = (items: string[], inSidebar = false) => {
    const filtered = items.filter((b) => b.trim().length > 0);
    if (filtered.length === 0) return "";
    const c = colorsFor(inSidebar);
    const gap = density === "compact" ? "2px" : "3px";
    const bulletChar = decorations.bulletStyle === "dash" ? "–" : "•";

    return `<ul style="margin:4px 0 0 0;padding:0;list-style:none;display:flex;flex-direction:column;gap:${gap};">
      ${filtered
        .map(
          (b) => `<li style="display:flex;align-items:flex-start;gap:7px;color:${c.primary};">
            ${
              decorations.bulletStyle !== "none"
                ? `<span style="color:${c.accent};font-weight:600;flex-shrink:0;">${bulletChar}</span>`
                : ""
            }
            <span style="flex:1;">${esc(b)}</span>
          </li>`
        )
        .join("")}
    </ul>`;
  };

  const renderContactLine = (opts: {
    stacked?: boolean;
    inSidebar?: boolean;
    onBanner?: boolean;
    centered?: boolean;
  }) => {
    if (contacts.length === 0) return "";
    const isLabeled = header.contactStyle === "labeled-stacked" && !opts.inSidebar;
    const isStacked = opts.stacked || header.contactStyle === "stacked" || isLabeled;
    const fontSize = Math.max(7.9, typography.bodySizePt - 0.8).toFixed(2);
    const textColor = opts.onBanner
      ? palette.headerText
      : opts.inSidebar
      ? palette.sidebarTextMuted
      : palette.textMuted;
    const iconColor = opts.onBanner
      ? palette.headerText
      : opts.inSidebar
      ? palette.sidebarAccent
      : palette.accent;

    if (isLabeled) {
      return `<div style="display:flex;flex-direction:column;gap:3px;font-size:${fontSize}pt;color:${textColor};">
        ${contacts
          .map(
            (c) =>
              `<div style="display:flex;align-items:baseline;gap:8px;"><span style="font-weight:700;min-width:54px;opacity:0.96;">${esc(c.label)}</span><span style="opacity:0.88;word-break:break-word;">${esc(c.text)}</span></div>`
          )
          .join("")}
      </div>`;
    }

    if (isStacked) {
      return `<div style="display:flex;flex-direction:column;gap:4px;font-size:${fontSize}pt;color:${textColor};opacity:${opts.onBanner ? 0.9 : 1};">
        ${contacts
          .map(
            (c) =>
              `<span style="display:inline-flex;align-items:center;gap:6px;word-break:break-word;">${
                header.showContactIcons ? contactIconSvg(c.kind, iconColor) : ""
              }<span>${esc(c.text)}</span></span>`
          )
          .join("")}
      </div>`;
    }

    const sep = header.contactStyle === "inline-pipes" ? " | " : "  •  ";
    const justify = opts.centered ? "center" : "flex-start";
    const colGap = header.showContactIcons ? "11px" : "0px";
    return `<div style="font-size:${fontSize}pt;color:${textColor};opacity:${opts.onBanner ? 0.9 : 1};display:flex;flex-wrap:wrap;justify-content:${justify};align-items:center;row-gap:3px;column-gap:${colGap};">
      ${contacts
        .map(
          (c, idx) =>
            `<span style="display:inline-flex;align-items:center;gap:4px;">${
              header.showContactIcons ? contactIconSvg(c.kind, iconColor) : ""
            }<span>${esc(c.text)}</span>${
              !header.showContactIcons && idx < contacts.length - 1
                ? `<span style="opacity:0.45;white-space:pre;">${sep}</span>`
                : ""
            }</span>`
        )
        .join("")}
    </div>`;
  };

  const wrapTimelineSection = (
    sectionId: SectionId,
    title: string,
    innerEntries: string
  ): string => {
    const c = colorsFor(false);
    const rail = hasTimelineRail
      ? `<div style="position:absolute;left:12.5px;top:${hasSectionBadge ? "24px" : "8px"};bottom:6px;width:1px;background:${c.divider};z-index:0;"></div>`
      : "";
    return `<section class="resume-block" style="position:relative;">${rail}${renderSectionTitle(title, sectionId, false)}${innerEntries}</section>`;
  };

  const renderTimelineNode = (color: string) => {
    const isDiamond = decorations.entryStyle === "timeline-diamonds";
    const size = isDiamond ? "6.5px" : "7px";
    const radius = isDiamond ? "1px" : "9999px";
    const rot = isDiamond ? "transform:rotate(45deg);" : "";
    return `<div style="width:26px;display:flex;justify-content:center;padding-top:5px;flex-shrink:0;position:relative;z-index:1;">
      <span style="width:${size};height:${size};border-radius:${radius};${rot}background:${color};display:block;"></span>
    </div>`;
  };

  const wrapEntry = (
    inSidebar: boolean,
    dateColText: string | null,
    innerHtml: string
  ): string => {
    const c = colorsFor(inSidebar);
    const useDateCol = !inSidebar && isSwissDateCol && dateColText !== null;

    if (!inSidebar && hasTimelineRail) {
      return `<div class="entry" style="display:flex;align-items:flex-start;gap:12px;">
        ${renderTimelineNode(c.accent)}
        ${
          useDateCol
            ? `<div style="width:84px;flex-shrink:0;font-size:${Math.max(7.6, typography.bodySizePt - 1).toFixed(2)}pt;font-weight:600;color:${c.primary};padding-top:1px;line-height:1.35;">${esc(dateColText)}</div>`
            : ""
        }
        <div style="flex:1;min-width:0;">${innerHtml}</div>
      </div>`;
    }

    let content = innerHtml;
    if (!inSidebar && decorations.entryStyle === "left-rule") {
      content = `<div style="border-left:2px solid ${c.divider};padding-left:11px;">${innerHtml}</div>`;
    }

    if (useDateCol) {
      return `<div class="entry" style="display:grid;grid-template-columns:106px 1fr;gap:14px;align-items:start;">
        <div style="font-size:${Math.max(7.8, typography.bodySizePt - 0.9).toFixed(2)}pt;color:${c.muted};padding-top:2px;line-height:1.35;">${esc(dateColText)}</div>
        <div style="min-width:0;">${content}</div>
      </div>`;
    }

    return `<div class="entry">${content}</div>`;
  };

  const smallPt = Math.max(7.9, typography.bodySizePt - 0.8).toFixed(2);

  const renderSection = (sectionId: SectionId, inSidebar = false): string => {
    if (hiddenSet.has(sectionId)) return "";
    const c = colorsFor(inSidebar);

    switch (sectionId) {
      case "summary":
        if (!resume.basics.summary.trim()) return "";
        return `<section class="resume-block">${
          decorations.hideSummaryTitle
            ? ""
            : renderSectionTitle(resume.sectionTitles.summary || "Summary", "summary", inSidebar)
        }<p style="margin:0;color:${c.primary};">${esc(resume.basics.summary)}</p></section>`;

      case "experience": {
        if (resume.experience.length === 0) return "";
        const itemsHtml = `<div style="display:flex;flex-direction:column;gap:${space.itemGap};">
          ${resume.experience
            .map((exp) => {
              const dateText = [exp.startDate, exp.current ? "Present" : exp.endDate]
                .filter(Boolean)
                .join(" – ");
              const meta = [dateText, exp.location].filter(Boolean).join(" · ");
              const useLeftCol = !inSidebar && isSwissDateCol;
              const companyLoc = [exp.company, exp.location].filter(Boolean).join(", ");
              const headHtml = decorations.subtitleItalic
                ? `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;">
                    <div style="font-weight:700;color:${c.primary};">${esc(exp.role || "Role")}</div>
                    ${!useLeftCol && dateText ? `<div style="font-size:${smallPt}pt;color:${c.muted};white-space:nowrap;">${esc(dateText)}</div>` : ""}
                  </div>
                  ${companyLoc ? `<div style="font-style:italic;color:${c.muted};font-size:${smallPt}pt;margin-top:1px;">${esc(companyLoc)}</div>` : ""}`
                : `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;">
                    <div style="font-weight:600;color:${c.primary};">${esc(exp.role || "Role")}${
                    exp.company ? `<span style="font-weight:500;color:${c.muted};"> · ${esc(exp.company)}</span>` : ""
                  }</div>
                    ${!useLeftCol && decorations.datePlacement !== "below-title" && meta ? `<div style="font-size:${smallPt}pt;color:${c.muted};white-space:nowrap;">${esc(meta)}</div>` : ""}
                    ${useLeftCol && exp.location ? `<div style="font-size:${smallPt}pt;color:${c.muted};white-space:nowrap;">${esc(exp.location)}</div>` : ""}
                  </div>
                  ${!useLeftCol && decorations.datePlacement === "below-title" && meta ? `<div style="font-size:${smallPt}pt;color:${c.muted};margin-top:1px;">${esc(meta)}</div>` : ""}`;
              return wrapEntry(inSidebar, useLeftCol ? dateText : null, headHtml + renderBullets(exp.bullets, inSidebar));
            })
            .join("")}
        </div>`;

        return inSidebar
          ? `<section class="resume-block">${renderSectionTitle(resume.sectionTitles.experience || "Experience", "experience", true)}${itemsHtml}</section>`
          : wrapTimelineSection("experience", resume.sectionTitles.experience || "Experience", itemsHtml);
      }

      case "projects": {
        if (resume.projects.length === 0) return "";
        const itemsHtml = `<div style="display:flex;flex-direction:column;gap:${space.itemGap};">
          ${resume.projects
            .map((proj) => {
              const useLeftCol = !inSidebar && isSwissDateCol;
              const rightMeta = useLeftCol
                ? proj.url
                  ? cleanUrl(proj.url)
                  : ""
                : [proj.date, proj.url ? cleanUrl(proj.url) : ""].filter(Boolean).join(" · ");
              const inner = `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;flex-wrap:wrap;">
                <div style="font-weight:700;color:${c.primary};">${esc(proj.name || "Project")}${
                proj.role
                  ? `<span style="font-weight:400;font-style:${decorations.subtitleItalic ? "italic" : "normal"};color:${c.muted};"> · ${esc(proj.role)}</span>`
                  : ""
              }</div>
                ${rightMeta ? `<div style="font-size:${smallPt}pt;color:${c.muted};">${esc(rightMeta)}</div>` : ""}
              </div>
              ${
                proj.technologies.length > 0
                  ? `<div style="font-size:${Math.max(7.8, typography.bodySizePt - 1).toFixed(2)}pt;font-style:${decorations.subtitleItalic ? "italic" : "normal"};color:${c.muted};margin-top:2px;">${esc(proj.technologies.join(" · "))}</div>`
                  : ""
              }
              ${renderBullets(proj.bullets, inSidebar)}`;
              return wrapEntry(inSidebar, useLeftCol ? proj.date || "" : null, inner);
            })
            .join("")}
        </div>`;
        return inSidebar
          ? `<section class="resume-block">${renderSectionTitle(resume.sectionTitles.projects || "Projects", "projects", true)}${itemsHtml}</section>`
          : wrapTimelineSection("projects", resume.sectionTitles.projects || "Projects", itemsHtml);
      }

      case "education": {
        if (resume.education.length === 0) return "";
        const itemsHtml = `<div style="display:flex;flex-direction:column;gap:${space.itemGap};">
          ${resume.education
            .map((edu) => {
              const degreeLine = [edu.degree, edu.field].filter(Boolean).join(" in ");
              const dateLine = [edu.startDate, edu.endDate].filter(Boolean).join(" – ");
              const useLeftCol = !inSidebar && isSwissDateCol;
              const instLine = [edu.institution, edu.location, edu.gpa ? `GPA ${edu.gpa}` : ""]
                .filter(Boolean)
                .join(" – ");
              const inner = decorations.subtitleItalic
                ? `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;">
                    <div style="font-weight:700;color:${c.primary};">${esc(degreeLine || edu.institution || "Education")}</div>
                    ${!inSidebar && !useLeftCol && dateLine ? `<div style="font-size:${smallPt}pt;color:${c.muted};white-space:nowrap;">${esc(dateLine)}</div>` : ""}
                  </div>
                  ${degreeLine && instLine ? `<div style="font-style:italic;color:${c.muted};font-size:${smallPt}pt;">${esc(instLine)}</div>` : ""}
                  ${renderBullets(edu.highlights, inSidebar)}`
                : `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;">
                    <div style="font-weight:600;color:${c.primary};">${esc(edu.institution || "Institution")}</div>
                    ${!inSidebar && !useLeftCol && dateLine ? `<div style="font-size:${smallPt}pt;color:${c.muted};white-space:nowrap;">${esc(dateLine)}</div>` : ""}
                  </div>
                  <div style="color:${c.muted};">${esc([degreeLine, edu.gpa ? `GPA ${edu.gpa}` : "", inSidebar ? dateLine : edu.location].filter(Boolean).join(" · "))}</div>
                  ${renderBullets(edu.highlights, inSidebar)}`;
              return wrapEntry(inSidebar, useLeftCol ? dateLine : null, inner);
            })
            .join("")}
        </div>`;
        return inSidebar
          ? `<section class="resume-block">${renderSectionTitle(resume.sectionTitles.education || "Education", "education", true)}${itemsHtml}</section>`
          : wrapTimelineSection("education", resume.sectionTitles.education || "Education", itemsHtml);
      }

      case "skills": {
        if (resume.skills.length === 0) return "";
        if (!inSidebar && decorations.skillStyle === "bullet-list") {
          const flatBullets = resume.skills.flatMap((g) =>
            resume.skills.length > 1 && g.category
              ? [`${g.category}: ${g.items.join(", ")}`]
              : g.items
          );
          const content = wrapEntry(false, isSwissDateCol ? "" : null, renderBullets(flatBullets, false));
          return wrapTimelineSection("skills", resume.sectionTitles.skills || "Skills", content);
        }

        const isTwoColGrid = decorations.skillStyle === "two-col-list" && !inSidebar;
        const inner = `<div style="display:${isTwoColGrid ? "grid;grid-template-columns:1fr 1fr;gap:10px 18px" : "flex;flex-direction:column;gap:7px"};${!inSidebar && hasTimelineRail ? "padding-left:38px;" : ""}">
          ${resume.skills
            .map((group) => {
              if (decorations.skillStyle === "pills" || decorations.skillStyle === "accent-pills") {
                const accentPill = decorations.skillStyle === "accent-pills";
                const bg = accentPill
                  ? c.accent
                  : inSidebar && sidebarIsDark
                  ? "rgba(255,255,255,0.11)"
                  : inSidebar
                  ? palette.background
                  : palette.sidebarBackground;
                const pillColor = accentPill
                  ? isDarkHex(c.accent)
                    ? "#FFFFFF"
                    : "#111827"
                  : c.primary;
                return `<div class="entry">
                  ${group.category ? `<div style="font-weight:600;font-size:${Math.max(8, typography.bodySizePt - 0.6).toFixed(2)}pt;color:${c.primary};margin-bottom:4px;">${esc(group.category)}</div>` : ""}
                  <div style="display:flex;flex-wrap:wrap;gap:4px;">
                    ${group.items.map((item) => `<span style="font-size:${Math.max(7.6, typography.bodySizePt - 1.1).toFixed(2)}pt;padding:2px 7px;border-radius:4px;border:${accentPill ? "none" : `1px solid ${c.divider}`};background:${bg};color:${pillColor};">${esc(item)}</span>`).join("")}
                  </div>
                </div>`;
              }
              if (decorations.skillStyle === "clean-list" || decorations.skillStyle === "two-col-list") {
                return `<div class="entry">${group.category ? `<div style="font-weight:600;color:${c.primary};margin-bottom:2px;">${esc(group.category)}</div>` : ""}<div style="color:${c.muted};">${esc(group.items.join(" · "))}</div></div>`;
              }
              return `<div class="entry">${group.category ? `<span style="font-weight:600;color:${c.primary};">${esc(group.category)}: </span>` : ""}<span style="color:${c.primary};">${esc(group.items.join(", "))}</span></div>`;
            })
            .join("")}
        </div>`;

        return inSidebar
          ? `<section class="resume-block">${renderSectionTitle(resume.sectionTitles.skills || "Skills", "skills", true)}${inner}</section>`
          : wrapTimelineSection("skills", resume.sectionTitles.skills || "Skills", inner);
      }

      case "certifications": {
        if (resume.certifications.length === 0) return "";
        const itemsHtml = `<div style="display:flex;flex-direction:column;gap:6px;">
          ${resume.certifications
            .map((cert) =>
              wrapEntry(
                inSidebar,
                !inSidebar && isSwissDateCol ? cert.date || "" : null,
                `<div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
                  <span style="font-weight:600;color:${c.primary};">${esc(cert.name)}</span>
                  ${!isSwissDateCol && cert.date ? `<span style="font-size:${smallPt}pt;color:${c.muted};">${esc(cert.date)}</span>` : ""}
                </div>
                ${cert.issuer ? `<div style="color:${c.muted};">${esc(cert.issuer)}</div>` : ""}`
              )
            )
            .join("")}
        </div>`;
        return inSidebar
          ? `<section class="resume-block">${renderSectionTitle(resume.sectionTitles.certifications || "Certifications", "certifications", true)}${itemsHtml}</section>`
          : wrapTimelineSection("certifications", resume.sectionTitles.certifications || "Certifications", itemsHtml);
      }

      case "languages": {
        if (resume.languages.length === 0) return "";
        const inner = `<div style="display:flex;flex-direction:${inSidebar ? "column" : "row"};flex-wrap:wrap;gap:${inSidebar ? "4px" : "14px"};${!inSidebar && hasTimelineRail ? "padding-left:38px;" : ""}">
          ${resume.languages
            .map(
              (lang) =>
                `<div class="entry"><span style="font-weight:600;color:${c.primary};">${esc(lang.name)}</span>${lang.proficiency ? `<span style="color:${c.muted};"> — ${esc(lang.proficiency)}</span>` : ""}</div>`
            )
            .join("")}
        </div>`;
        return inSidebar
          ? `<section class="resume-block">${renderSectionTitle(resume.sectionTitles.languages || "Languages", "languages", true)}${inner}</section>`
          : wrapTimelineSection("languages", resume.sectionTitles.languages || "Languages", inner);
      }

      case "custom": {
        if (resume.customSections.length === 0) return "";
        return resume.customSections
          .map((sec) => {
            const itemsHtml = `<div style="display:flex;flex-direction:column;gap:${space.itemGap};">
              ${sec.items
                .map((item) =>
                  wrapEntry(
                    inSidebar,
                    !inSidebar && isSwissDateCol ? item.date || "" : null,
                    `<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap;">
                      <div style="font-weight:600;color:${c.primary};">${esc(item.heading)}${item.subheading ? `<span style="font-weight:400;color:${c.muted};"> · ${esc(item.subheading)}</span>` : ""}</div>
                      ${!isSwissDateCol && item.date ? `<span style="font-size:${smallPt}pt;color:${c.muted};">${esc(item.date)}</span>` : ""}
                    </div>
                    ${renderBullets(item.details, inSidebar)}`
                  )
                )
                .join("")}
            </div>`;
            return inSidebar
              ? `<section class="resume-block">${renderSectionTitle(sec.title || "Additional", "custom", true)}${itemsHtml}</section>`
              : wrapTimelineSection("custom", sec.title || "Additional", itemsHtml);
          })
          .join("");
      }

      default:
        return "";
    }
  };

  const wrapSingleWithPageMargins = (innerContent: string, topOnFirst = true) => `
    <table class="page-frame">
      <thead>
        <tr><td style="height:${topOnFirst ? space.pageMarginY : 24}px;padding:0;border:0;"></td></tr>
      </thead>
      <tbody>
        <tr><td style="padding:0;border:0;vertical-align:top;">${innerContent}</td></tr>
      </tbody>
      <tfoot>
        <tr><td style="height:${space.pageMarginY}px;padding:0;border:0;"></td></tr>
      </tfoot>
    </table>
  `;

  const wrapTwoColWithPageMargins = (
    leftCellHtml: string,
    rightCellHtml: string,
    leftWidthPct: number
  ) => `
    <table class="page-frame" style="table-layout:fixed;width:100%;">
      <colgroup>
        <col style="width:${leftWidthPct}%;" />
        <col style="width:${100 - leftWidthPct}%;" />
      </colgroup>
      <thead>
        <tr><td colspan="2" style="height:${space.pageMarginY}px;padding:0;border:0;"></td></tr>
      </thead>
      <tbody>
        <tr>
          <td style="width:${leftWidthPct}%;padding:0;border:0;vertical-align:top;">${leftCellHtml}</td>
          <td style="width:${100 - leftWidthPct}%;padding:0;border:0;vertical-align:top;">${rightCellHtml}</td>
        </tr>
      </tbody>
      <tfoot>
        <tr><td colspan="2" style="height:${space.pageMarginY}px;padding:0;border:0;"></td></tr>
      </tfoot>
    </table>
  `;

  const fixedSidebarBackdrop = isTwoCol
    ? `<div class="fixed-sidebar-bg" style="position:fixed;top:0;bottom:0;${
        sidebarOnRight ? "right:0;" : "left:0;"
      }width:${design.sidebarWidthPercent}%;background:${palette.sidebarBackground};${
        sidebarIsDark
          ? ""
          : sidebarOnRight
          ? `border-left:1px solid ${palette.divider};`
          : `border-right:1px solid ${palette.divider};`
      }z-index:0;pointer-events:none;"></div>`
    : "";

  let bodyInner = "";

  if (isBannerTwoCol) {
    const bannerBg =
      palette.headerBackground !== "#FFFFFF" ? palette.headerBackground : palette.accent;
    const bannerText = isDarkHex(bannerBg) ? "#FFFFFF" : palette.headerText;

    const bannerHtml = `<header style="position:relative;z-index:2;background:${bannerBg};color:${bannerText};padding:${space.bannerPadding};display:flex;align-items:center;justify-content:space-between;gap:20px;">
      <div style="display:flex;align-items:center;gap:18px;flex:1;">
        ${showPhoto && photo.placement === "header-left" ? renderPhoto(false) : ""}
        <div>
          <h1 style="font-family:${headingFont};font-size:${typography.nameSizePt}pt;font-weight:700;line-height:1.12;margin:0;color:${bannerText};">${esc(resume.basics.fullName || "Your Name")}</h1>
          ${resume.basics.headline ? `<div style="font-size:${(typography.bodySizePt + 1.3).toFixed(2)}pt;font-weight:500;color:${bannerText};opacity:0.88;margin-top:4px;">${esc(resume.basics.headline)}</div>` : ""}
          <div style="margin-top:10px;">${renderContactLine({ onBanner: true })}</div>
        </div>
      </div>
      ${showPhoto && photo.placement !== "header-left" ? renderPhoto(false) : ""}
    </header>`;

    const sidebarInner = `<aside style="color:${palette.sidebarTextPrimary};padding:0 ${space.sidebarPaddingX};display:flex;flex-direction:column;gap:${space.sectionGap};">
      ${design.sections.sidebar.map((id) => renderSection(id, true)).join("")}
    </aside>`;
    const mainInner = `<main style="padding:0 ${space.mainPaddingX};display:flex;flex-direction:column;gap:${space.sectionGap};">
      ${design.sections.main.map((id) => renderSection(id, false)).join("")}
    </main>`;

    bodyInner = `${fixedSidebarBackdrop}${bannerHtml}${wrapTwoColWithPageMargins(
      sidebarInner,
      mainInner,
      design.sidebarWidthPercent
    )}`;
  } else if (isTwoCol) {
    const sidebarInner = `<aside style="color:${palette.sidebarTextPrimary};padding:0 ${space.sidebarPaddingX};display:flex;flex-direction:column;gap:${space.sectionGap};">
      ${showPhoto && photo.placement === "sidebar-top" ? `<div style="display:flex;justify-content:center;margin-bottom:2px;">${renderPhoto(true)}</div>` : ""}
      <div class="resume-block">${renderSectionTitle("Contact", "contact", true)}${renderContactLine({ stacked: true, inSidebar: true })}</div>
      ${design.sections.sidebar.map((id) => renderSection(id, true)).join("")}
    </aside>`;

    const mainInner = `<main style="padding:0 ${space.mainPaddingX};display:flex;flex-direction:column;gap:${space.sectionGap};">
      <header style="display:flex;align-items:center;justify-content:space-between;gap:16px;${
        header.style === "bottom-border"
          ? `border-bottom:1.5px solid ${palette.divider};padding-bottom:12px;`
          : "padding-bottom:2px;"
      }">
        <div style="flex:1;">
          <h1 style="font-family:${headingFont};font-size:${typography.nameSizePt}pt;font-weight:700;line-height:1.14;margin:0;color:${palette.textPrimary};">${esc(resume.basics.fullName || "Your Name")}</h1>
          ${resume.basics.headline ? `<div style="font-size:${(typography.bodySizePt + 1.2).toFixed(2)}pt;font-weight:500;color:${palette.accent};margin-top:4px;">${esc(resume.basics.headline)}</div>` : ""}
        </div>
        ${showPhoto && photo.placement !== "sidebar-top" ? renderPhoto(false) : ""}
      </header>
      ${design.sections.main.map((id) => renderSection(id, false)).join("")}
    </main>`;

    bodyInner = `${fixedSidebarBackdrop}${
      sidebarOnRight
        ? wrapTwoColWithPageMargins(mainInner, sidebarInner, 100 - design.sidebarWidthPercent)
        : wrapTwoColWithPageMargins(sidebarInner, mainInner, design.sidebarWidthPercent)
    }`;
  } else {
    const isTinted = header.style === "tinted-band" || isFullBleedBanner;
    const isSplit = layout === "split-header-single" || header.alignment === "split";
    const isCentered = !isSplit && header.alignment === "center";
    const showHeaderPhotoLeft = showPhoto && photo.placement === "header-left";
    const showHeaderPhotoRight =
      showPhoto && (photo.placement === "header-right" || photo.placement === "sidebar-top");

    const headerStyle = [
      `background:${isTinted ? palette.headerBackground : "transparent"}`,
      `color:${isTinted ? palette.headerText : palette.textPrimary}`,
      `padding:${isFullBleedBanner ? space.bannerPadding : isTinted ? "22px 26px" : "0 0 14px 0"}`,
      `margin-bottom:${isFullBleedBanner ? "0" : space.sectionGap}`,
      header.style === "bottom-border" ? `border-bottom:1.5px solid ${palette.divider}` : "",
      header.style === "accent-left" ? `border-left:4px solid ${palette.accent};padding-left:16px` : "",
      isTinted && !isFullBleedBanner ? "border-radius:6px" : "",
    ]
      .filter(Boolean)
      .join(";");

    const nameColor = isTinted ? palette.headerText : palette.textPrimary;
    const headlineColor = isTinted ? palette.headerText : palette.accent;

    const headerHtml = isSplit
      ? `<header style="${headerStyle}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:20px;">
            <div style="display:flex;align-items:center;gap:16px;flex:1;">
              ${showHeaderPhotoLeft ? renderPhoto(false) : ""}
              <div>
                <h1 style="font-family:${headingFont};font-size:${typography.nameSizePt}pt;font-weight:700;line-height:1.12;margin:0;color:${nameColor};">${esc(resume.basics.fullName || "Your Name")}</h1>
                ${resume.basics.headline ? `<div style="font-size:${(typography.bodySizePt + 1.2).toFixed(2)}pt;font-weight:500;color:${headlineColor};margin-top:4px;">${esc(resume.basics.headline)}</div>` : ""}
              </div>
            </div>
            <div style="display:flex;align-items:center;gap:14px;text-align:right;">
              ${renderContactLine({ stacked: true, onBanner: isTinted })}
              ${showHeaderPhotoRight ? renderPhoto(false) : ""}
            </div>
          </div>
        </header>`
      : `<header style="${headerStyle}">
          <div style="display:flex;flex-direction:${isCentered ? "column" : "row"};align-items:center;justify-content:${isCentered ? "center" : "space-between"};gap:18px;text-align:${isCentered ? "center" : "left"};">
            ${isCentered && showPhoto ? renderPhoto(false) : ""}
            ${!isCentered && showHeaderPhotoLeft ? renderPhoto(false) : ""}
            <div style="flex:1;">
              <h1 style="font-family:${headingFont};font-size:${typography.nameSizePt}pt;font-weight:700;line-height:1.14;margin:0;color:${nameColor};">${esc(resume.basics.fullName || "Your Name")}</h1>
              ${resume.basics.headline ? `<div style="font-size:${(typography.bodySizePt + 1.1).toFixed(2)}pt;font-weight:500;color:${headlineColor};opacity:${isTinted ? 0.88 : 1};margin-top:4px;">${esc(resume.basics.headline)}</div>` : ""}
              <div style="margin-top:10px;">${renderContactLine({ onBanner: isTinted, centered: isCentered })}</div>
            </div>
            ${!isCentered && showHeaderPhotoRight ? renderPhoto(false) : ""}
          </div>
        </header>`;

    if (isFullBleedBanner) {
      const bodyOnly = `<div style="padding:0 ${space.pagePaddingX};display:flex;flex-direction:column;gap:${space.sectionGap};">
        ${design.sections.main.map((id) => renderSection(id, false)).join("")}
      </div>`;
      bodyInner = `${headerHtml}${wrapSingleWithPageMargins(bodyOnly, false)}`;
    } else {
      const singleInner = `<div style="padding:0 ${space.pagePaddingX};">
        ${headerHtml}
        <div style="display:flex;flex-direction:column;gap:${space.sectionGap};">
          ${design.sections.main.map((id) => renderSection(id, false)).join("")}
        </div>
      </div>`;
      bodyInner = wrapSingleWithPageMargins(singleInner, true);
    }
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link rel="stylesheet" href="${GOOGLE_FONTS_HREF}" />
  <style>
    @page {
      size: ${pageSize};
      margin: 0;
    }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: ${palette.background};
      color: ${palette.textPrimary};
      font-family: ${bodyFont};
      font-size: ${typography.bodySizePt}pt;
      line-height: ${space.lineHeight};
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page-frame {
      width: 100%;
      border-collapse: collapse;
      border-spacing: 0;
      position: relative;
      z-index: 1;
    }
    .page-frame thead { display: table-header-group; }
    .page-frame tfoot { display: table-footer-group; }
    .entry {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .section-heading {
      break-after: avoid;
      page-break-after: avoid;
    }
  </style>
</head>
<body>${bodyInner}</body>
</html>`;
}
