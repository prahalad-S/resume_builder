"use client";

import React from "react";
import type { ResumeData, SectionId } from "@/lib/schemas/resume";
import {
  FONT_CATALOG,
  isDarkHex,
  isTwoColumnLayout,
  type DesignSpec,
} from "@/lib/schemas/design";

interface ResumeRendererProps {
  resume: ResumeData;
  design: DesignSpec;
  photoDataUrl?: string | null;
  forPrint?: boolean;
  onSelectSection?: (section: SectionId | "basics") => void;
}

const PAGE_DIMENSIONS = {
  A4: { widthPx: 794, minHeightPx: 1123 },
  Letter: { widthPx: 816, minHeightPx: 1056 },
} as const;

const DENSITY_TOKENS = {
  compact: {
    pagePadding: "28px 38px",
    bodyPaddingX: "38px",
    bodyPaddingY: "22px",
    sidebarPadding: "26px 22px",
    mainPadding: "26px 32px",
    bannerPadding: "22px 38px",
    sectionGap: "13px",
    itemGap: "8px",
    lineHeight: 1.36,
  },
  balanced: {
    pagePadding: "42px 48px",
    bodyPaddingX: "46px",
    bodyPaddingY: "26px",
    sidebarPadding: "34px 26px",
    mainPadding: "34px 38px",
    bannerPadding: "26px 46px",
    sectionGap: "19px",
    itemGap: "12px",
    lineHeight: 1.46,
  },
  airy: {
    pagePadding: "50px 56px",
    bodyPaddingX: "52px",
    bodyPaddingY: "32px",
    sidebarPadding: "42px 30px",
    mainPadding: "42px 44px",
    bannerPadding: "32px 52px",
    sectionGap: "25px",
    itemGap: "15px",
    lineHeight: 1.56,
  },
} as const;

function cleanUrl(url: string): string {
  return url.replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

type ContactKind = "location" | "phone" | "email" | "website" | "linkedin" | "github";

interface ContactItem {
  kind: ContactKind;
  label: string;
  text: string;
}

function getContactItems(basics: ResumeData["basics"]): ContactItem[] {
  const items: ContactItem[] = [];
  if (basics.location) items.push({ kind: "location", label: "Address", text: basics.location });
  if (basics.phone) items.push({ kind: "phone", label: "Phone", text: basics.phone });
  if (basics.email) items.push({ kind: "email", label: "E-mail", text: basics.email });
  if (basics.website)
    items.push({ kind: "website", label: "Website", text: cleanUrl(basics.website) });
  if (basics.linkedin)
    items.push({ kind: "linkedin", label: "LinkedIn", text: cleanUrl(basics.linkedin) });
  if (basics.github) items.push({ kind: "github", label: "GitHub", text: cleanUrl(basics.github) });
  return items;
}

function ContactSvgIcon({ kind, color }: { kind: ContactKind; color: string }) {
  const common = {
    width: 11,
    height: 11,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    style: { flexShrink: 0, display: "inline-block" },
  };
  switch (kind) {
    case "email":
      return (
        <svg {...common}>
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      );
    case "phone":
      return (
        <svg {...common}>
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
        </svg>
      );
    case "location":
      return (
        <svg {...common}>
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
          <circle cx="12" cy="10" r="3" />
        </svg>
      );
    case "linkedin":
      return (
        <svg {...common}>
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
          <rect width="4" height="12" x="2" y="9" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      );
    case "github":
      return (
        <svg {...common}>
          <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
          <path d="M2 12h20" />
        </svg>
      );
  }
}

function SectionBadgeSvgIcon({ sectionId, color }: { sectionId: SectionId | "contact"; color: string }) {
  const common = {
    width: 12,
    height: 12,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    style: { display: "block" },
  };
  switch (sectionId) {
    case "experience":
      return (
        <svg {...common}>
          <rect width="20" height="14" x="2" y="7" rx="2" ry="2" />
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
        </svg>
      );
    case "education":
      return (
        <svg {...common}>
          <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
          <path d="M6 12v5c3 3 9 3 12 0v-5" />
        </svg>
      );
    case "skills":
      return (
        <svg {...common}>
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      );
    case "projects":
      return (
        <svg {...common}>
          <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3z" />
          <path d="M12 12l8-4.5M12 12v9M12 12 4 7.5" />
        </svg>
      );
    case "certifications":
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="6" />
          <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
        </svg>
      );
    case "languages":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
        </svg>
      );
  }
}

function getPhotoRadius(shape: DesignSpec["photo"]["shape"]): string {
  if (shape === "circle") return "9999px";
  if (shape === "rounded") return "10px";
  return "2px";
}

function getTracking(tracking: DesignSpec["typography"]["sectionTitleTracking"]): string {
  if (tracking === "wide") return "0.12em";
  if (tracking === "tight") return "0.01em";
  return "0.06em";
}

export function ResumeRenderer({
  resume,
  design,
  photoDataUrl,
  forPrint = false,
  onSelectSection,
}: ResumeRendererProps) {
  const { palette, typography, header, photo, decorations, density, layout, pageSize } = design;
  const dims = PAGE_DIMENSIONS[pageSize];
  const space = DENSITY_TOKENS[density];
  const headingFont = FONT_CATALOG[typography.headingFont]?.cssFamily ?? FONT_CATALOG.inter.cssFamily;
  const bodyFont = FONT_CATALOG[typography.bodyFont]?.cssFamily ?? FONT_CATALOG.inter.cssFamily;

  const isTwoCol = isTwoColumnLayout(layout);
  const isBannerTwoCol = layout === "banner-two-column-left";
  const isSwissDateCol = layout === "swiss-date-column" || decorations.datePlacement === "left-column";
  const isFullBleedBanner = !isTwoCol && header.style === "full-bleed-banner";
  const sidebarIsDark = isDarkHex(palette.sidebarBackground);

  const hasSectionBadge = !isTwoCol && decorations.sectionIconStyle !== "none";
  const hasTimelineRail =
    !isTwoCol &&
    (decorations.entryStyle === "timeline-diamonds" || decorations.entryStyle === "timeline-dots");

  const showPhoto = Boolean(photo.enabled && photoDataUrl);
  const contacts = getContactItems(resume.basics);
  const hiddenSet = new Set(design.sections.hidden);

  const interactiveProps = (target: SectionId | "basics") =>
    onSelectSection
      ? {
          onClick: (e: React.MouseEvent) => {
            e.stopPropagation();
            onSelectSection(target);
          },
          className:
            "cursor-pointer rounded transition-shadow hover:ring-1 hover:ring-zinc-400/50 hover:ring-offset-4",
          title: `Click to edit ${target === "basics" ? "Personal Info" : target}`,
        }
      : {};

  const getColors = (inSidebar: boolean) => ({
    primary: inSidebar ? palette.sidebarTextPrimary : palette.textPrimary,
    muted: inSidebar ? palette.sidebarTextMuted : palette.textMuted,
    accent: inSidebar ? palette.sidebarAccent : palette.accent,
    divider: inSidebar && sidebarIsDark ? "rgba(255,255,255,0.18)" : palette.divider,
  });

  const renderPhoto = (inSidebar = false, extraStyle?: React.CSSProperties) => {
    if (!showPhoto || !photoDataUrl) return null;
    const c = getColors(inSidebar);
    return (
      <div
        style={{
          width: `${photo.sizePx}px`,
          height: `${photo.sizePx}px`,
          borderRadius: getPhotoRadius(photo.shape),
          overflow: "hidden",
          flexShrink: 0,
          border: photo.border ? `2px solid ${c.accent}` : `1px solid ${c.divider}`,
          backgroundColor: inSidebar ? "rgba(255,255,255,0.08)" : palette.sidebarBackground,
          ...extraStyle,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photoDataUrl}
          alt={resume.basics.fullName || "Profile"}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            display: "block",
          }}
        />
      </div>
    );
  };

  const renderSectionIconBadge = (sectionId: SectionId | "contact", bgColor: string) => {
    const iconColor = isDarkHex(bgColor) ? "#FFFFFF" : "#111827";
    const isDiamond = decorations.sectionIconStyle === "diamond";
    const isCircle = decorations.sectionIconStyle === "circle";

    return (
      <div
        style={{
          width: "26px",
          height: "26px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          position: "relative",
          zIndex: 2,
        }}
      >
        <div
          style={{
            width: isDiamond ? "20px" : "24px",
            height: isDiamond ? "20px" : "24px",
            backgroundColor: bgColor,
            borderRadius: isCircle ? "9999px" : isDiamond ? "2.5px" : "4px",
            transform: isDiamond ? "rotate(45deg)" : undefined,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div style={{ transform: isDiamond ? "rotate(-45deg)" : undefined }}>
            <SectionBadgeSvgIcon sectionId={sectionId} color={iconColor} />
          </div>
        </div>
      </div>
    );
  };

  const renderSectionTitle = (
    title: string,
    sectionId: SectionId | "contact",
    inSidebar = false
  ) => {
    const c = getColors(inSidebar);
    const showBadge = !inSidebar && decorations.sectionIconStyle !== "none";
    const baseStyle: React.CSSProperties = {
      fontFamily: headingFont,
      fontSize: `${Math.max(9.5, typography.bodySizePt * (showBadge ? 1.24 : 0.96))}pt`,
      fontWeight: 700,
      textTransform: typography.sectionTitleUppercase ? "uppercase" : "none",
      letterSpacing: getTracking(typography.sectionTitleTracking),
      color: showBadge ? c.primary : c.accent,
      margin: 0,
      marginBottom: showBadge ? "10px" : "8px",
      display: "flex",
      alignItems: "center",
      gap: showBadge ? "12px" : "8px",
    };

    const titleInner = (
      <>
        {showBadge && renderSectionIconBadge(sectionId, c.accent)}
        <span>{title}</span>
      </>
    );

    if (decorations.sectionDivider === "thin-line") {
      return (
        <div
          className="resume-section-heading"
          style={{
            ...baseStyle,
            borderBottom: `1px solid ${c.divider}`,
            paddingBottom: "4px",
          }}
        >
          {titleInner}
        </div>
      );
    }

    if (decorations.sectionDivider === "accent-bar") {
      return (
        <div className="resume-section-heading" style={{ marginBottom: "9px" }}>
          <div style={{ ...baseStyle, marginBottom: "4px" }}>{titleInner}</div>
          <div
            style={{
              width: "26px",
              height: "2px",
              backgroundColor: c.accent,
              borderRadius: "2px",
            }}
          />
        </div>
      );
    }

    if (decorations.sectionDivider === "left-accent") {
      return (
        <div
          className="resume-section-heading"
          style={{
            ...baseStyle,
            borderLeft: `3px solid ${c.accent}`,
            paddingLeft: "8px",
          }}
        >
          {titleInner}
        </div>
      );
    }

    return (
      <div className="resume-section-heading" style={baseStyle}>
        {titleInner}
      </div>
    );
  };

  const renderBullets = (items: string[], inSidebar = false) => {
    const filtered = items.filter((b) => b.trim().length > 0);
    if (filtered.length === 0) return null;
    const c = getColors(inSidebar);

    return (
      <ul
        style={{
          margin: "4px 0 0 0",
          padding: 0,
          listStyle: "none",
          display: "flex",
          flexDirection: "column",
          gap: density === "compact" ? "2px" : "3px",
        }}
      >
        {filtered.map((bullet, idx) => (
          <li
            key={idx}
            style={{
              display: "flex",
              alignItems: "flex-start",
              gap: "7px",
              color: c.primary,
            }}
          >
            {decorations.bulletStyle !== "none" && (
              <span
                style={{
                  color: c.accent,
                  fontWeight: 600,
                  flexShrink: 0,
                  lineHeight: space.lineHeight,
                }}
              >
                {decorations.bulletStyle === "dash" ? "–" : "•"}
              </span>
            )}
            <span style={{ flex: 1 }}>{bullet}</span>
          </li>
        ))}
      </ul>
    );
  };

  const renderContactLine = (opts: {
    stacked?: boolean;
    inSidebar?: boolean;
    onBanner?: boolean;
    centered?: boolean;
  }) => {
    if (contacts.length === 0) return null;
    const isLabeled = header.contactStyle === "labeled-stacked" && !opts.inSidebar;
    const isStacked = opts.stacked || header.contactStyle === "stacked" || isLabeled;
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
    const fontSize = `${Math.max(7.9, typography.bodySizePt - 0.8)}pt`;

    if (isLabeled) {
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "3px",
            fontSize,
            color: textColor,
          }}
        >
          {contacts.map((c, i) => (
            <div key={i} style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
              <span style={{ fontWeight: 700, minWidth: "54px", opacity: 0.96 }}>{c.label}</span>
              <span style={{ opacity: 0.88, wordBreak: "break-word" }}>{c.text}</span>
            </div>
          ))}
        </div>
      );
    }

    if (isStacked) {
      return (
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "4px",
            fontSize,
            color: textColor,
            opacity: opts.onBanner ? 0.9 : 1,
          }}
        >
          {contacts.map((c, i) => (
            <span
              key={i}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                wordBreak: "break-word",
              }}
            >
              {header.showContactIcons && <ContactSvgIcon kind={c.kind} color={iconColor} />}
              <span>{c.text}</span>
            </span>
          ))}
        </div>
      );
    }

    const separator = header.contactStyle === "inline-pipes" ? " | " : "  •  ";
    return (
      <div
        style={{
          fontSize,
          color: textColor,
          opacity: opts.onBanner ? 0.9 : 1,
          display: "flex",
          flexWrap: "wrap",
          justifyContent: opts.centered ? "center" : "flex-start",
          alignItems: "center",
          rowGap: "3px",
          columnGap: header.showContactIcons ? "11px" : "0px",
        }}
      >
        {contacts.map((c, i) => (
          <span
            key={i}
            style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}
          >
            {header.showContactIcons && <ContactSvgIcon kind={c.kind} color={iconColor} />}
            <span>{c.text}</span>
            {!header.showContactIcons && i < contacts.length - 1 ? (
              <span style={{ opacity: 0.45, whiteSpace: "pre" }}>{separator}</span>
            ) : null}
          </span>
        ))}
      </div>
    );
  };

  /**
   * Renders a timeline-aligned row: [26px diamond/dot rail axis] [optional 92px date column] [content]
   */
  const wrapTimelineSection = (
    sectionId: SectionId,
    title: string,
    entries: React.ReactNode
  ) => {
    const c = getColors(false);
    if (!hasSectionBadge && !hasTimelineRail) {
      return (
        <section key={sectionId} {...interactiveProps(sectionId)}>
          {renderSectionTitle(title, sectionId, false)}
          {entries}
        </section>
      );
    }

    return (
      <section
        key={sectionId}
        style={{ position: "relative" }}
        {...interactiveProps(sectionId)}
      >
        {/* Continuous vertical hairline aligned straight down the 26px badge center (13px) */}
        {hasTimelineRail && (
          <div
            style={{
              position: "absolute",
              left: "12.5px",
              top: hasSectionBadge ? "24px" : "8px",
              bottom: "6px",
              width: "1px",
              backgroundColor: c.divider,
              zIndex: 0,
            }}
          />
        )}
        {renderSectionTitle(title, sectionId, false)}
        {entries}
      </section>
    );
  };

  const renderTimelineNode = (color: string) => {
    const isDiamond = decorations.entryStyle === "timeline-diamonds";
    return (
      <div
        style={{
          width: "26px",
          display: "flex",
          justifyContent: "center",
          paddingTop: "5px",
          flexShrink: 0,
          position: "relative",
          zIndex: 1,
        }}
      >
        <span
          style={{
            width: isDiamond ? "6.5px" : "7px",
            height: isDiamond ? "6.5px" : "7px",
            borderRadius: isDiamond ? "1px" : "9999px",
            transform: isDiamond ? "rotate(45deg)" : undefined,
            backgroundColor: color,
            display: "block",
          }}
        />
      </div>
    );
  };

  const wrapEntry = (
    key: string,
    inSidebar: boolean,
    dateColText: string | null,
    content: React.ReactNode
  ) => {
    const c = getColors(inSidebar);
    const useDateColumn = !inSidebar && isSwissDateCol && dateColText !== null;

    if (!inSidebar && hasTimelineRail) {
      return (
        <div
          key={key}
          className="resume-entry"
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "12px",
          }}
        >
          {renderTimelineNode(c.accent)}
          {useDateColumn && (
            <div
              style={{
                width: "84px",
                flexShrink: 0,
                fontSize: `${Math.max(7.6, typography.bodySizePt - 1)}pt`,
                fontWeight: 600,
                color: c.primary,
                paddingTop: "1px",
                lineHeight: 1.35,
              }}
            >
              {dateColText}
            </div>
          )}
          <div style={{ flex: 1, minWidth: 0 }}>{content}</div>
        </div>
      );
    }

    let inner = content;
    if (!inSidebar && decorations.entryStyle === "left-rule") {
      inner = (
        <div style={{ borderLeft: `2px solid ${c.divider}`, paddingLeft: "11px" }}>
          {content}
        </div>
      );
    }

    if (useDateColumn) {
      return (
        <div
          key={key}
          className="resume-entry"
          style={{
            display: "grid",
            gridTemplateColumns: "106px 1fr",
            gap: "14px",
            alignItems: "start",
          }}
        >
          <div
            style={{
              fontSize: `${Math.max(7.8, typography.bodySizePt - 0.9)}pt`,
              color: c.muted,
              paddingTop: "2px",
              lineHeight: 1.35,
            }}
          >
            {dateColText}
          </div>
          <div style={{ minWidth: 0 }}>{inner}</div>
        </div>
      );
    }

    return (
      <div key={key} className="resume-entry">
        {inner}
      </div>
    );
  };

  const renderSection = (sectionId: SectionId, inSidebar = false) => {
    if (hiddenSet.has(sectionId)) return null;
    const c = getColors(inSidebar);
    const smallPt = `${Math.max(7.9, typography.bodySizePt - 0.8)}pt`;

    switch (sectionId) {
      case "summary": {
        if (!resume.basics.summary.trim()) return null;
        return (
          <section key="summary" {...interactiveProps("summary")}>
            {!decorations.hideSummaryTitle &&
              renderSectionTitle(resume.sectionTitles.summary || "Summary", "summary", inSidebar)}
            <p style={{ margin: 0, color: c.primary }}>{resume.basics.summary}</p>
          </section>
        );
      }

      case "experience": {
        if (resume.experience.length === 0) return null;
        const list = (
          <div style={{ display: "flex", flexDirection: "column", gap: space.itemGap }}>
            {resume.experience.map((exp) => {
              const dateText = [exp.startDate, exp.current ? "Present" : exp.endDate]
                .filter(Boolean)
                .join(" – ");
              const meta = [dateText, exp.location].filter(Boolean).join(" · ");
              const useLeftCol = !inSidebar && isSwissDateCol;
              const companyLoc = [exp.company, exp.location].filter(Boolean).join(", ");

              return wrapEntry(
                exp.id,
                inSidebar,
                useLeftCol ? dateText : null,
                <>
                  {decorations.subtitleItalic ? (
                    <>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "baseline",
                          gap: "10px",
                        }}
                      >
                        <div style={{ fontWeight: 700, color: c.primary }}>
                          {exp.role || "Role Title"}
                        </div>
                        {!useLeftCol && dateText && (
                          <div style={{ fontSize: smallPt, color: c.muted, whiteSpace: "nowrap" }}>
                            {dateText}
                          </div>
                        )}
                      </div>
                      {companyLoc && (
                        <div
                          style={{
                            fontStyle: "italic",
                            color: c.muted,
                            fontSize: smallPt,
                            marginTop: "1px",
                          }}
                        >
                          {companyLoc}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "baseline",
                          gap: "12px",
                          flexWrap: "wrap",
                        }}
                      >
                        <div style={{ fontWeight: 600, color: c.primary }}>
                          {exp.role || "Role Title"}
                          {exp.company ? (
                            <span style={{ fontWeight: 500, color: c.muted }}> · {exp.company}</span>
                          ) : null}
                        </div>
                        {!useLeftCol && decorations.datePlacement !== "below-title" && meta && (
                          <div style={{ fontSize: smallPt, color: c.muted, whiteSpace: "nowrap" }}>
                            {meta}
                          </div>
                        )}
                        {useLeftCol && exp.location && (
                          <div style={{ fontSize: smallPt, color: c.muted, whiteSpace: "nowrap" }}>
                            {exp.location}
                          </div>
                        )}
                      </div>
                      {!useLeftCol && decorations.datePlacement === "below-title" && meta && (
                        <div style={{ fontSize: smallPt, color: c.muted, marginTop: "1px" }}>
                          {meta}
                        </div>
                      )}
                    </>
                  )}
                  {renderBullets(exp.bullets, inSidebar)}
                </>
              );
            })}
          </div>
        );

        return inSidebar ? (
          <section key="experience" {...interactiveProps("experience")}>
            {renderSectionTitle(resume.sectionTitles.experience || "Experience", "experience", true)}
            {list}
          </section>
        ) : (
          wrapTimelineSection("experience", resume.sectionTitles.experience || "Experience", list)
        );
      }

      case "projects": {
        if (resume.projects.length === 0) return null;
        const list = (
          <div style={{ display: "flex", flexDirection: "column", gap: space.itemGap }}>
            {resume.projects.map((proj) => {
              const useLeftCol = !inSidebar && isSwissDateCol;
              const rightMeta = useLeftCol
                ? proj.url
                  ? cleanUrl(proj.url)
                  : ""
                : [proj.date, proj.url ? cleanUrl(proj.url) : ""].filter(Boolean).join(" · ");

              return wrapEntry(
                proj.id,
                inSidebar,
                useLeftCol ? proj.date || "" : null,
                <>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      gap: "12px",
                      flexWrap: "wrap",
                    }}
                  >
                    <div style={{ fontWeight: 700, color: c.primary }}>
                      {proj.name || "Project"}
                      {proj.role ? (
                        <span
                          style={{
                            fontWeight: 400,
                            fontStyle: decorations.subtitleItalic ? "italic" : "normal",
                            color: c.muted,
                          }}
                        >
                          {" "}
                          · {proj.role}
                        </span>
                      ) : null}
                    </div>
                    {rightMeta && (
                      <div style={{ fontSize: smallPt, color: c.muted }}>{rightMeta}</div>
                    )}
                  </div>
                  {proj.technologies.length > 0 && (
                    <div
                      style={{
                        fontSize: `${Math.max(7.8, typography.bodySizePt - 1)}pt`,
                        fontStyle: decorations.subtitleItalic ? "italic" : "normal",
                        color: c.muted,
                        marginTop: "2px",
                      }}
                    >
                      {proj.technologies.join(" · ")}
                    </div>
                  )}
                  {renderBullets(proj.bullets, inSidebar)}
                </>
              );
            })}
          </div>
        );

        return inSidebar ? (
          <section key="projects" {...interactiveProps("projects")}>
            {renderSectionTitle(resume.sectionTitles.projects || "Projects", "projects", true)}
            {list}
          </section>
        ) : (
          wrapTimelineSection("projects", resume.sectionTitles.projects || "Projects", list)
        );
      }

      case "education": {
        if (resume.education.length === 0) return null;
        const list = (
          <div style={{ display: "flex", flexDirection: "column", gap: space.itemGap }}>
            {resume.education.map((edu) => {
              const degreeLine = [edu.degree, edu.field].filter(Boolean).join(" in ");
              const dateLine = [edu.startDate, edu.endDate].filter(Boolean).join(" – ");
              const useLeftCol = !inSidebar && isSwissDateCol;
              const instLine = [edu.institution, edu.location, edu.gpa ? `GPA ${edu.gpa}` : ""]
                .filter(Boolean)
                .join(" – ");

              return wrapEntry(
                edu.id,
                inSidebar,
                useLeftCol ? dateLine : null,
                decorations.subtitleItalic ? (
                  <>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "baseline",
                        gap: "8px",
                      }}
                    >
                      <div style={{ fontWeight: 700, color: c.primary }}>
                        {degreeLine || edu.institution || "Education"}
                      </div>
                      {!inSidebar && !useLeftCol && dateLine && (
                        <div style={{ fontSize: smallPt, color: c.muted, whiteSpace: "nowrap" }}>
                          {dateLine}
                        </div>
                      )}
                    </div>
                    {degreeLine && instLine && (
                      <div style={{ fontStyle: "italic", color: c.muted, fontSize: smallPt }}>
                        {instLine}
                      </div>
                    )}
                    {renderBullets(edu.highlights, inSidebar)}
                  </>
                ) : (
                  <>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "baseline",
                        gap: "8px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ fontWeight: 600, color: c.primary }}>
                        {edu.institution || "Institution"}
                      </div>
                      {!inSidebar && !useLeftCol && dateLine && (
                        <div style={{ fontSize: smallPt, color: c.muted, whiteSpace: "nowrap" }}>
                          {dateLine}
                        </div>
                      )}
                    </div>
                    <div style={{ color: c.muted }}>
                      {[
                        degreeLine,
                        edu.gpa ? `GPA ${edu.gpa}` : "",
                        inSidebar ? dateLine : edu.location,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </div>
                    {renderBullets(edu.highlights, inSidebar)}
                  </>
                )
              );
            })}
          </div>
        );

        return inSidebar ? (
          <section key="education" {...interactiveProps("education")}>
            {renderSectionTitle(resume.sectionTitles.education || "Education", "education", true)}
            {list}
          </section>
        ) : (
          wrapTimelineSection("education", resume.sectionTitles.education || "Education", list)
        );
      }

      case "skills": {
        if (resume.skills.length === 0) return null;

        if (!inSidebar && decorations.skillStyle === "bullet-list") {
          const flatBullets = resume.skills.flatMap((g) =>
            resume.skills.length > 1 && g.category
              ? [`${g.category}: ${g.items.join(", ")}`]
              : g.items
          );
          const content = wrapEntry(
            "skills_bullets",
            false,
            isSwissDateCol ? "" : null,
            renderBullets(flatBullets, false)
          );
          return wrapTimelineSection("skills", resume.sectionTitles.skills || "Skills", content);
        }

        const isTwoColGrid = decorations.skillStyle === "two-col-list" && !inSidebar;
        const inner = (
          <div
            style={{
              display: isTwoColGrid ? "grid" : "flex",
              gridTemplateColumns: isTwoColGrid ? "1fr 1fr" : undefined,
              flexDirection: isTwoColGrid ? undefined : "column",
              gap: isTwoColGrid ? "10px 18px" : "7px",
              paddingLeft: !inSidebar && hasTimelineRail ? "38px" : undefined,
            }}
          >
            {resume.skills.map((group) => (
              <div key={group.id} className="resume-entry">
                {decorations.skillStyle === "pills" ||
                decorations.skillStyle === "accent-pills" ? (
                  <div>
                    {group.category && (
                      <div
                        style={{
                          fontWeight: 600,
                          fontSize: `${Math.max(8, typography.bodySizePt - 0.6)}pt`,
                          color: c.primary,
                          marginBottom: "4px",
                        }}
                      >
                        {group.category}
                      </div>
                    )}
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
                      {group.items.map((item, idx) => {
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
                        return (
                          <span
                            key={idx}
                            style={{
                              fontSize: `${Math.max(7.6, typography.bodySizePt - 1.1)}pt`,
                              padding: "2px 7px",
                              borderRadius: "4px",
                              border: accentPill ? "none" : `1px solid ${c.divider}`,
                              backgroundColor: bg,
                              color: pillColor,
                            }}
                          >
                            {item}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                ) : decorations.skillStyle === "clean-list" ||
                  decorations.skillStyle === "two-col-list" ? (
                  <div>
                    {group.category && (
                      <div style={{ fontWeight: 600, color: c.primary, marginBottom: "2px" }}>
                        {group.category}
                      </div>
                    )}
                    <div style={{ color: c.muted }}>{group.items.join(" · ")}</div>
                  </div>
                ) : (
                  <div>
                    {group.category ? (
                      <span style={{ fontWeight: 600, color: c.primary }}>{group.category}: </span>
                    ) : null}
                    <span style={{ color: c.primary }}>{group.items.join(", ")}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        );

        return inSidebar ? (
          <section key="skills" {...interactiveProps("skills")}>
            {renderSectionTitle(resume.sectionTitles.skills || "Skills", "skills", true)}
            {inner}
          </section>
        ) : (
          wrapTimelineSection("skills", resume.sectionTitles.skills || "Skills", inner)
        );
      }

      case "certifications": {
        if (resume.certifications.length === 0) return null;
        const list = (
          <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            {resume.certifications.map((cert) =>
              wrapEntry(
                cert.id,
                inSidebar,
                !inSidebar && isSwissDateCol ? cert.date || "" : null,
                <>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontWeight: 600, color: c.primary }}>{cert.name}</span>
                    {!isSwissDateCol && cert.date && (
                      <span style={{ fontSize: smallPt, color: c.muted }}>{cert.date}</span>
                    )}
                  </div>
                  {cert.issuer && <div style={{ color: c.muted }}>{cert.issuer}</div>}
                </>
              )
            )}
          </div>
        );

        return inSidebar ? (
          <section key="certifications" {...interactiveProps("certifications")}>
            {renderSectionTitle(
              resume.sectionTitles.certifications || "Certifications",
              "certifications",
              true
            )}
            {list}
          </section>
        ) : (
          wrapTimelineSection(
            "certifications",
            resume.sectionTitles.certifications || "Certifications",
            list
          )
        );
      }

      case "languages": {
        if (resume.languages.length === 0) return null;
        const inner = (
          <div
            style={{
              display: "flex",
              flexDirection: inSidebar ? "column" : "row",
              flexWrap: "wrap",
              gap: inSidebar ? "4px" : "14px",
              paddingLeft: !inSidebar && hasTimelineRail ? "38px" : undefined,
            }}
          >
            {resume.languages.map((lang) => (
              <div key={lang.id} className="resume-entry">
                <span style={{ fontWeight: 600, color: c.primary }}>{lang.name}</span>
                {lang.proficiency ? (
                  <span style={{ color: c.muted }}> — {lang.proficiency}</span>
                ) : null}
              </div>
            ))}
          </div>
        );

        return inSidebar ? (
          <section key="languages" {...interactiveProps("languages")}>
            {renderSectionTitle(resume.sectionTitles.languages || "Languages", "languages", true)}
            {inner}
          </section>
        ) : (
          wrapTimelineSection("languages", resume.sectionTitles.languages || "Languages", inner)
        );
      }

      case "custom": {
        if (resume.customSections.length === 0) return null;
        return (
          <React.Fragment key="custom">
            {resume.customSections.map((sec) => {
              const list = (
                <div style={{ display: "flex", flexDirection: "column", gap: space.itemGap }}>
                  {sec.items.map((item) =>
                    wrapEntry(
                      item.id,
                      inSidebar,
                      !inSidebar && isSwissDateCol ? item.date || "" : null,
                      <>
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "baseline",
                            gap: "10px",
                            flexWrap: "wrap",
                          }}
                        >
                          <div style={{ fontWeight: 600, color: c.primary }}>
                            {item.heading}
                            {item.subheading ? (
                              <span style={{ fontWeight: 400, color: c.muted }}>
                                {" "}
                                · {item.subheading}
                              </span>
                            ) : null}
                          </div>
                          {!isSwissDateCol && item.date && (
                            <span style={{ fontSize: smallPt, color: c.muted }}>{item.date}</span>
                          )}
                        </div>
                        {renderBullets(item.details, inSidebar)}
                      </>
                    )
                  )}
                </div>
              );

              return inSidebar ? (
                <section key={sec.id} {...interactiveProps("custom")}>
                  {renderSectionTitle(sec.title || "Additional", "custom", true)}
                  {list}
                </section>
              ) : (
                wrapTimelineSection("custom", sec.title || "Additional", list)
              );
            })}
          </React.Fragment>
        );
      }

      default:
        return null;
    }
  };

  const renderSingleColumnHeader = () => {
    const isTinted = header.style === "tinted-band" || header.style === "full-bleed-banner";
    const isFullBleed = header.style === "full-bleed-banner";
    const isSplit = layout === "split-header-single" || header.alignment === "split";
    const isCentered = !isSplit && header.alignment === "center";
    const showHeaderPhotoLeft = showPhoto && photo.placement === "header-left";
    const showHeaderPhotoRight =
      showPhoto && (photo.placement === "header-right" || photo.placement === "sidebar-top");

    const wrapperStyle: React.CSSProperties = {
      backgroundColor: isTinted ? palette.headerBackground : "transparent",
      color: isTinted ? palette.headerText : palette.textPrimary,
      padding: isFullBleed ? space.bannerPadding : isTinted ? "22px 26px" : "0 0 14px 0",
      marginBottom: isFullBleed ? 0 : space.sectionGap,
      borderBottom:
        header.style === "bottom-border" ? `1.5px solid ${palette.divider}` : undefined,
      borderLeft:
        header.style === "accent-left" ? `4px solid ${palette.accent}` : undefined,
      paddingLeft:
        header.style === "accent-left" ? "16px" : isFullBleed ? space.bodyPaddingX : isTinted ? "26px" : undefined,
      borderRadius: isTinted && !isFullBleed ? "6px" : 0,
    };

    if (isSplit) {
      return (
        <header style={wrapperStyle} {...interactiveProps("basics")}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "20px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "16px", flex: 1 }}>
              {showHeaderPhotoLeft && renderPhoto(false)}
              <div>
                <h1
                  style={{
                    fontFamily: headingFont,
                    fontSize: `${typography.nameSizePt}pt`,
                    fontWeight: 700,
                    lineHeight: 1.12,
                    margin: 0,
                    color: isTinted ? palette.headerText : palette.textPrimary,
                  }}
                >
                  {resume.basics.fullName || "Your Name"}
                </h1>
                {resume.basics.headline && (
                  <div
                    style={{
                      fontSize: `${typography.bodySizePt + 1.2}pt`,
                      fontWeight: 500,
                      color: isTinted ? palette.headerText : palette.accent,
                      opacity: isTinted ? 0.9 : 1,
                      marginTop: "4px",
                    }}
                  >
                    {resume.basics.headline}
                  </div>
                )}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "14px", textAlign: "right" }}>
              {renderContactLine({ stacked: true, onBanner: isTinted })}
              {showHeaderPhotoRight && renderPhoto(false)}
            </div>
          </div>
        </header>
      );
    }

    return (
      <header style={wrapperStyle} {...interactiveProps("basics")}>
        <div
          style={{
            display: "flex",
            flexDirection: isCentered ? "column" : "row",
            alignItems: "center",
            justifyContent: isCentered ? "center" : "space-between",
            gap: "18px",
            textAlign: isCentered ? "center" : "left",
          }}
        >
          {isCentered && showPhoto && renderPhoto(false)}
          {!isCentered && showHeaderPhotoLeft && renderPhoto(false)}

          <div style={{ flex: 1 }}>
            <h1
              style={{
                fontFamily: headingFont,
                fontSize: `${typography.nameSizePt}pt`,
                fontWeight: 700,
                lineHeight: 1.14,
                margin: 0,
                color: isTinted ? palette.headerText : palette.textPrimary,
              }}
            >
              {resume.basics.fullName || "Your Name"}
            </h1>
            {resume.basics.headline && (
              <div
                style={{
                  fontSize: `${typography.bodySizePt + 1.1}pt`,
                  fontWeight: 500,
                  color: isTinted ? palette.headerText : palette.accent,
                  opacity: isTinted ? 0.88 : 1,
                  marginTop: "4px",
                }}
              >
                {resume.basics.headline}
              </div>
            )}
            <div style={{ marginTop: "10px" }}>
              {renderContactLine({ onBanner: isTinted, centered: isCentered })}
            </div>
          </div>

          {!isCentered && showHeaderPhotoRight && renderPhoto(false)}
        </div>
      </header>
    );
  };

  const sheetStyle: React.CSSProperties = {
    width: `${dims.widthPx}px`,
    minHeight: forPrint ? undefined : `${dims.minHeightPx}px`,
    backgroundColor: palette.background,
    color: palette.textPrimary,
    fontFamily: bodyFont,
    fontSize: `${typography.bodySizePt}pt`,
    lineHeight: space.lineHeight,
    position: "relative",
    overflow: "hidden",
  };

  if (isBannerTwoCol) {
    const bannerBg =
      palette.headerBackground !== "#FFFFFF" ? palette.headerBackground : palette.accent;
    const bannerText = isDarkHex(bannerBg) ? "#FFFFFF" : palette.headerText;

    return (
      <div
        className="resume-sheet"
        style={{ ...sheetStyle, display: "flex", flexDirection: "column" }}
      >
        <header
          style={{
            backgroundColor: bannerBg,
            color: bannerText,
            padding: space.bannerPadding,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "20px",
          }}
          {...interactiveProps("basics")}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px", flex: 1 }}>
            {showPhoto && photo.placement === "header-left" && renderPhoto(false)}
            <div>
              <h1
                style={{
                  fontFamily: headingFont,
                  fontSize: `${typography.nameSizePt}pt`,
                  fontWeight: 700,
                  lineHeight: 1.12,
                  margin: 0,
                  color: bannerText,
                }}
              >
                {resume.basics.fullName || "Your Name"}
              </h1>
              {resume.basics.headline && (
                <div
                  style={{
                    fontSize: `${typography.bodySizePt + 1.3}pt`,
                    fontWeight: 500,
                    color: bannerText,
                    opacity: 0.88,
                    marginTop: "4px",
                  }}
                >
                  {resume.basics.headline}
                </div>
              )}
              <div style={{ marginTop: "10px" }}>{renderContactLine({ onBanner: true })}</div>
            </div>
          </div>
          {showPhoto && photo.placement !== "header-left" && renderPhoto(false)}
        </header>

        <div style={{ display: "flex", flex: 1, alignItems: "stretch" }}>
          <aside
            style={{
              width: `${design.sidebarWidthPercent}%`,
              backgroundColor: palette.sidebarBackground,
              color: palette.sidebarTextPrimary,
              padding: space.sidebarPadding,
              display: "flex",
              flexDirection: "column",
              gap: space.sectionGap,
              borderRight: sidebarIsDark ? undefined : `1px solid ${palette.divider}`,
            }}
          >
            {design.sections.sidebar.map((secId) => renderSection(secId, true))}
          </aside>
          <main
            style={{
              flex: 1,
              padding: space.mainPadding,
              display: "flex",
              flexDirection: "column",
              gap: space.sectionGap,
            }}
          >
            {design.sections.main.map((secId) => renderSection(secId, false))}
          </main>
        </div>
      </div>
    );
  }

  if (isTwoCol) {
    const sidebarOnRight = layout === "two-column-right-sidebar";
    const sidebarCol = (
      <aside
        style={{
          width: `${design.sidebarWidthPercent}%`,
          backgroundColor: palette.sidebarBackground,
          color: palette.sidebarTextPrimary,
          padding: space.sidebarPadding,
          display: "flex",
          flexDirection: "column",
          gap: space.sectionGap,
          borderRight: !sidebarOnRight && !sidebarIsDark ? `1px solid ${palette.divider}` : undefined,
          borderLeft: sidebarOnRight && !sidebarIsDark ? `1px solid ${palette.divider}` : undefined,
        }}
      >
        {showPhoto && photo.placement === "sidebar-top" && (
          <div style={{ display: "flex", justifyContent: "center", marginBottom: "2px" }}>
            {renderPhoto(true)}
          </div>
        )}

        <div {...interactiveProps("basics")}>
          {renderSectionTitle("Contact", "contact", true)}
          {renderContactLine({ stacked: true, inSidebar: true })}
        </div>

        {design.sections.sidebar.map((secId) => renderSection(secId, true))}
      </aside>
    );

    const mainCol = (
      <main
        style={{
          flex: 1,
          padding: space.mainPadding,
          display: "flex",
          flexDirection: "column",
          gap: space.sectionGap,
        }}
      >
        <header
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "16px",
            borderBottom:
              header.style === "bottom-border" ? `1.5px solid ${palette.divider}` : undefined,
            paddingBottom: header.style === "bottom-border" ? "12px" : "2px",
          }}
          {...interactiveProps("basics")}
        >
          <div style={{ flex: 1 }}>
            <h1
              style={{
                fontFamily: headingFont,
                fontSize: `${typography.nameSizePt}pt`,
                fontWeight: 700,
                lineHeight: 1.14,
                margin: 0,
                color: palette.textPrimary,
              }}
            >
              {resume.basics.fullName || "Your Name"}
            </h1>
            {resume.basics.headline && (
              <div
                style={{
                  fontSize: `${typography.bodySizePt + 1.2}pt`,
                  fontWeight: 500,
                  color: palette.accent,
                  marginTop: "4px",
                }}
              >
                {resume.basics.headline}
              </div>
            )}
          </div>
          {showPhoto && photo.placement !== "sidebar-top" && renderPhoto(false)}
        </header>

        {design.sections.main.map((secId) => renderSection(secId, false))}
      </main>
    );

    return (
      <div className="resume-sheet" style={{ ...sheetStyle, display: "flex", alignItems: "stretch" }}>
        {sidebarOnRight ? (
          <>
            {mainCol}
            {sidebarCol}
          </>
        ) : (
          <>
            {sidebarCol}
            {mainCol}
          </>
        )}
      </div>
    );
  }

  // Single-column / split-header-single / swiss-date-column (with full-bleed banner support!)
  if (isFullBleedBanner) {
    return (
      <div className="resume-sheet" style={sheetStyle}>
        {renderSingleColumnHeader()}
        <div
          style={{
            padding: `${space.bodyPaddingY} ${space.bodyPaddingX} 36px ${space.bodyPaddingX}`,
            display: "flex",
            flexDirection: "column",
            gap: space.sectionGap,
          }}
        >
          {design.sections.main.map((secId) => renderSection(secId, false))}
        </div>
      </div>
    );
  }

  return (
    <div className="resume-sheet" style={{ ...sheetStyle, padding: space.pagePadding }}>
      {renderSingleColumnHeader()}
      <div style={{ display: "flex", flexDirection: "column", gap: space.sectionGap }}>
        {design.sections.main.map((secId) => renderSection(secId, false))}
      </div>
    </div>
  );
}
