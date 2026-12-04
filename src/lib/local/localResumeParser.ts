import {
  createId,
  normalizeResumeData,
  type ResumeData,
  type ExperienceItem,
  type EducationItem,
  type SkillGroup,
  type ProjectItem,
  type CertificationItem,
  type LanguageItem,
} from "@/lib/schemas/resume";

type SectionKey =
  | "header"
  | "summary"
  | "experience"
  | "education"
  | "skills"
  | "projects"
  | "certifications"
  | "languages"
  | "custom";

const SECTION_PATTERNS: Array<{ key: SectionKey; regex: RegExp }> = [
  {
    key: "summary",
    regex:
      /^(?:professional\s+)?(?:summary|profile|about\s*me|about|objective|career\s+objective|executive\s+summary)$/i,
  },
  {
    key: "experience",
    regex:
      /^(?:work\s+|professional\s+|relevant\s+)?(?:experience|employment(?:\s+history)?|career\s+history|work\s+history)$/i,
  },
  {
    key: "education",
    regex: /^(?:education|academic(?:\s+background)?|qualifications|degrees)$/i,
  },
  {
    key: "skills",
    regex:
      /^(?:technical\s+|core\s+|key\s+)?(?:skills|competencies|technologies|tech\s+stack|tools\s*&\s*technologies|expertise)$/i,
  },
  {
    key: "projects",
    regex: /^(?:selected\s+|key\s+|personal\s+|notable\s+)?(?:projects|portfolio)$/i,
  },
  {
    key: "certifications",
    regex: /^(?:certifications?|licenses?(?:\s*&\s*certifications?)?|credentials|courses)$/i,
  },
  {
    key: "languages",
    regex: /^(?:languages?)$/i,
  },
  {
    key: "custom",
    regex: /^(?:awards?(?:\s*&\s*honors?)?|honors?|publications?|volunteering|volunteer\s+experience|achievements?|interests?)$/i,
  },
];

const DATE_RANGE_REGEX =
  /((?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+)?(?:19|20)\d{2}|\d{1,2}\/(?:19|20)\d{2})\s*(?:[-–—]|to)\s*((?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+)?(?:19|20)\d{2}|\d{1,2}\/(?:19|20)\d{2}|Present|Current|Now)/i;

const SINGLE_YEAR_REGEX = /\b((?:19|20)\d{2})\b/;
const BULLET_PREFIX_REGEX = /^[\s]*([•▪▫◦●○‣⁃\-–—*]|\d+[.)])\s+/;

function detectSectionHeading(line: string): { key: SectionKey; rawTitle: string } | null {
  const cleaned = line
    .replace(/^[\s\-–—•*:|#]+/, "")
    .replace(/[:|\s\-–—]+$/, "")
    .trim();
  if (!cleaned || cleaned.length > 42) return null;
  for (const { key, regex } of SECTION_PATTERNS) {
    if (regex.test(cleaned)) {
      return { key, rawTitle: cleaned };
    }
  }
  return null;
}

function stripBullet(line: string): string {
  return line.replace(BULLET_PREFIX_REGEX, "").trim();
}

function isBulletLine(line: string): boolean {
  return BULLET_PREFIX_REGEX.test(line);
}

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "me.com",
  "proton.me",
  "protonmail.com",
  "aol.com",
  "rediffmail.com",
]);

function extractContactsFromText(text: string) {
  const emailMatch = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  const email = emailMatch?.[0] ?? "";
  // Remove the matched email address before scanning for website URLs so "gmail.com" is never captured!
  const textWithoutEmail = email ? text.replace(new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), " ") : text;

  const phoneMatch = textWithoutEmail.match(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3}\)?[\s.-]?)\d{3}[\s.-]?\d{4}/);
  const linkedinMatch = textWithoutEmail.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i);
  const githubMatch = textWithoutEmail.match(/(?:https?:\/\/)?(?:www\.)?github\.com\/[A-Za-z0-9_-]+/i);

  const textForWeb = textWithoutEmail
    .replace(linkedinMatch?.[0] || "", " ")
    .replace(githubMatch?.[0] || "", " ");
  const websiteMatch = textForWeb.match(
    /(?:https?:\/\/|www\.)[a-z0-9-]+\.[a-z]{2,}(?:\/[^\s|,•]*)?|\b(?!linkedin\.com|github\.com)[a-z0-9-]+\.(?:io|dev|design|ai|portfolio|me)(?:\/[^\s|,•]*)?/i
  );
  const rawWebsite = websiteMatch?.[0]?.trim() ?? "";
  const cleanHost = rawWebsite.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split("/")[0].toLowerCase();

  return {
    email,
    phone: phoneMatch?.[0]?.trim() ?? "",
    linkedin: linkedinMatch?.[0] ?? "",
    github: githubMatch?.[0] ?? "",
    website: rawWebsite && !FREE_EMAIL_DOMAINS.has(cleanHost) ? rawWebsite : "",
  };
}

function parseExperienceSection(lines: string[]): ExperienceItem[] {
  const items: ExperienceItem[] = [];
  let current: ExperienceItem | null = null;

  const pushCurrent = () => {
    if (current && (current.role || current.company || current.bullets.length > 0)) {
      items.push(current);
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;

    const dateMatch = raw.match(DATE_RANGE_REGEX);
    const bullet = isBulletLine(raw);

    if (dateMatch && !bullet) {
      const startDate = dateMatch[1].trim();
      const endDate = dateMatch[2].trim();
      const isPresent = /present|current|now/i.test(endDate);
      const withoutDate = raw
        .replace(dateMatch[0], "")
        .replace(/[|•·()[\]]+\s*$/, "")
        .replace(/^\s*[|•·()[\]]+/, "")
        .trim();

      // If previous line was a non-bullet short title without dates and current only had date or company
      if (
        current &&
        current.bullets.length === 0 &&
        !current.startDate &&
        withoutDate.length < 70
      ) {
        current.startDate = startDate;
        current.endDate = isPresent ? "Present" : endDate;
        current.current = isPresent;
        if (!current.company && withoutDate) {
          current.company = withoutDate;
        } else if (!current.location && withoutDate) {
          current.location = withoutDate;
        }
        continue;
      }

      pushCurrent();
      const parts = withoutDate
        .split(/\s*(?:\||·|•|—|–|\sat\s|\s-\s)\s*/i)
        .map((p) => p.trim())
        .filter(Boolean);

      current = {
        id: createId("exp"),
        role: parts[0] || "",
        company: parts[1] || "",
        location: parts[2] || "",
        startDate,
        endDate: isPresent ? "Present" : endDate,
        current: isPresent,
        bullets: [],
      };
      continue;
    }

    if (bullet) {
      if (!current) {
        current = {
          id: createId("exp"),
          company: "",
          role: "Experience",
          location: "",
          startDate: "",
          endDate: "",
          current: false,
          bullets: [],
        };
      }
      current.bullets.push(stripBullet(raw));
      continue;
    }

    // Non-bullet line without a date
    const nextLine = lines[i + 1]?.trim() || "";
    const nextHasDate = DATE_RANGE_REGEX.test(nextLine);
    if (!current || (current.bullets.length > 0 && raw.length < 90)) {
      pushCurrent();
      const parts = raw
        .split(/\s*(?:\||·|•|—|–|\sat\s|\s-\s)\s*/i)
        .map((p) => p.trim())
        .filter(Boolean);
      current = {
        id: createId("exp"),
        role: parts[0] || raw,
        company: parts[1] || "",
        location: parts[2] || "",
        startDate: "",
        endDate: "",
        current: false,
        bullets: [],
      };
    } else if (current.bullets.length === 0 && !current.company && (nextHasDate || raw.length < 75)) {
      const parts = raw
        .split(/\s*(?:\||·|•|,)\s*/)
        .map((p) => p.trim())
        .filter(Boolean);
      current.company = parts[0] || raw;
      if (parts[1] && !current.location) current.location = parts.slice(1).join(", ");
    } else {
      // Continuation or unbulleted accomplishment line
      if (current.bullets.length > 0 && /^[a-z]/.test(raw)) {
        current.bullets[current.bullets.length - 1] += ` ${raw}`;
      } else {
        current.bullets.push(raw);
      }
    }
  }

  pushCurrent();
  return items;
}

function parseEducationSection(lines: string[]): EducationItem[] {
  const items: EducationItem[] = [];
  let current: EducationItem | null = null;
  const degreeRegex =
    /\b(B\.?S\.?|B\.?A\.?|B\.?F\.?A\.?|B\.?Tech|B\.?E\.?|M\.?S\.?|M\.?A\.?|M\.?B\.?A\.?|M\.?Tech|Ph\.?D\.?|Bachelor(?:'s)?|Master(?:'s)?|Associate(?:'s)?|Diploma)\b/i;

  const pushCurrent = () => {
    if (current && (current.institution || current.degree)) {
      items.push(current);
    }
  };

  for (const rawLine of lines) {
    const raw = rawLine.trim();
    if (!raw) continue;

    if (isBulletLine(raw)) {
      if (current) current.highlights.push(stripBullet(raw));
      continue;
    }

    const dateMatch = raw.match(DATE_RANGE_REGEX);
    const singleYear = !dateMatch ? raw.match(SINGLE_YEAR_REGEX) : null;
    const gpaMatch = raw.match(/GPA[:\s]*([0-9]\.\d{1,2}(?:\/[0-9.]+)?)/i);
    const cleaned = raw
      .replace(dateMatch?.[0] || "", "")
      .replace(gpaMatch?.[0] || "", "")
      .replace(/[|•·,\-–—]+\s*$/, "")
      .trim();

    const hasDegree = degreeRegex.test(cleaned);

    if (!current || (current.institution && current.degree && !hasDegree && cleaned.length > 6)) {
      pushCurrent();
      current = {
        id: createId("edu"),
        institution: hasDegree ? "" : cleaned,
        degree: hasDegree ? cleaned : "",
        field: "",
        location: "",
        startDate: dateMatch?.[1]?.trim() || "",
        endDate: dateMatch?.[2]?.trim() || singleYear?.[1] || "",
        gpa: gpaMatch?.[1] || "",
        highlights: [],
      };
    } else {
      if (dateMatch) {
        current.startDate = current.startDate || dateMatch[1].trim();
        current.endDate = current.endDate || dateMatch[2].trim();
      } else if (singleYear && !current.endDate) {
        current.endDate = singleYear[1];
      }
      if (gpaMatch && !current.gpa) current.gpa = gpaMatch[1];

      if (hasDegree && !current.degree) {
        current.degree = cleaned;
      } else if (!current.institution && cleaned) {
        current.institution = cleaned;
      } else if (cleaned && cleaned.length > 4) {
        current.highlights.push(cleaned);
      }
    }
  }

  pushCurrent();
  return items;
}

function parseSkillsSection(lines: string[]): SkillGroup[] {
  const groups: SkillGroup[] = [];
  const flatItems: string[] = [];

  for (const rawLine of lines) {
    const raw = stripBullet(rawLine.trim());
    if (!raw) continue;

    const colonIdx = raw.indexOf(":");
    if (colonIdx > 1 && colonIdx < 32) {
      const category = raw.slice(0, colonIdx).trim();
      const rest = raw.slice(colonIdx + 1).trim();
      const items = rest
        .split(/[,|•·;/]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (items.length > 0) {
        groups.push({ id: createId("sk"), category, items });
        continue;
      }
    }

    const parts = raw
      .split(/[,|•·;]+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0 && s.length < 45);
    flatItems.push(...parts);
  }

  if (flatItems.length > 0) {
    groups.push({ id: createId("sk"), category: groups.length > 0 ? "Other" : "Core Skills", items: flatItems });
  }

  return groups;
}

function parseProjectsSection(lines: string[]): ProjectItem[] {
  const items: ProjectItem[] = [];
  let current: ProjectItem | null = null;

  for (const rawLine of lines) {
    const raw = rawLine.trim();
    if (!raw) continue;

    if (isBulletLine(raw)) {
      if (!current) {
        current = {
          id: createId("proj"),
          name: "Project",
          role: "",
          url: "",
          date: "",
          technologies: [],
          bullets: [],
        };
      }
      current.bullets.push(stripBullet(raw));
      continue;
    }

    if (!current || (current.bullets.length > 0 && raw.length < 95)) {
      if (current) items.push(current);
      const yearMatch = raw.match(DATE_RANGE_REGEX) || raw.match(SINGLE_YEAR_REGEX);
      const urlMatch = raw.match(/(?:https?:\/\/)?(?:github\.com|[\w-]+\.[\w.-]+)\/\S+/i);
      const name = raw
        .replace(yearMatch?.[0] || "", "")
        .replace(urlMatch?.[0] || "", "")
        .replace(/[|•·\-–—]+\s*$/, "")
        .trim();
      current = {
        id: createId("proj"),
        name: name || raw,
        role: "",
        url: urlMatch?.[0] || "",
        date: yearMatch?.[0] || "",
        technologies: [],
        bullets: [],
      };
    } else {
      current.bullets.push(raw);
    }
  }

  if (current) items.push(current);
  return items;
}

function parseCertificationsSection(lines: string[]): CertificationItem[] {
  return lines
    .map((l) => stripBullet(l.trim()))
    .filter(Boolean)
    .map((line) => {
      const year = line.match(SINGLE_YEAR_REGEX)?.[1] || "";
      const withoutYear = line.replace(year, "").replace(/[()\-–—,|]+\s*$/, "").trim();
      const parts = withoutYear.split(/\s*(?:—|–|-|\||by)\s*/i).filter(Boolean);
      return {
        id: createId("cert"),
        name: parts[0] || withoutYear,
        issuer: parts[1] || "",
        date: year,
        url: "",
      };
    });
}

function parseLanguagesSection(lines: string[]): LanguageItem[] {
  const items: LanguageItem[] = [];
  for (const rawLine of lines) {
    const cleaned = stripBullet(rawLine.trim());
    if (!cleaned) continue;
    for (const chunk of cleaned.split(/[,|•·]+/)) {
      const c = chunk.trim();
      if (!c) continue;
      const match = c.match(/^([A-Za-z\s]+?)(?:\s*[-–—:(]\s*([^)]+)\)?)?$/);
      if (match) {
        items.push({
          id: createId("lang"),
          name: match[1].trim(),
          proficiency: (match[2] || "").trim(),
        });
      }
    }
  }
  return items;
}

/**
 * 100% offline heuristic resume parser — zero API calls, instant execution.
 */
export function parseResumeLocally(rawText: string): ResumeData {
  const normalizedLines = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\t/g, "  ")
    .split("\n")
    .map((l) => l.trim());

  const buckets: Record<Exclude<SectionKey, "custom">, string[]> = {
    header: [],
    summary: [],
    experience: [],
    education: [],
    skills: [],
    projects: [],
    certifications: [],
    languages: [],
  };
  const customBuckets: Array<{ title: string; lines: string[] }> = [];

  let activeKey: SectionKey = "header";
  let activeCustomIdx = -1;

  for (const line of normalizedLines) {
    if (!line) continue;
    const heading = detectSectionHeading(line);
    if (heading) {
      activeKey = heading.key;
      if (heading.key === "custom") {
        customBuckets.push({ title: heading.rawTitle, lines: [] });
        activeCustomIdx = customBuckets.length - 1;
      }
      continue;
    }

    if (activeKey === "custom" && activeCustomIdx >= 0) {
      customBuckets[activeCustomIdx].lines.push(line);
    } else if (activeKey !== "custom") {
      buckets[activeKey].push(line);
    }
  }

  const headerText = buckets.header.join(" | ");
  const contacts = extractContactsFromText(rawText.slice(0, 1400));

  // First non-contact line in header is almost always Full Name
  const isContactHeavy = (line: string) =>
    /@|https?:\/\/|linkedin\.com|github\.com|\+?\d[\d\s()-]{7,}/i.test(line);

  const nonContactHeaderLines = buckets.header.filter((l) => !isContactHeavy(l));
  const fullName = nonContactHeaderLines[0] || buckets.header[0] || "";
  let headline = "";
  let location = "";

  for (const line of nonContactHeaderLines.slice(1)) {
    if (!location && /^[A-Za-z\s.-]+,\s*[A-Za-z\s.]{2,20}$/.test(line)) {
      location = line;
    } else if (!headline && line.length <= 85) {
      headline = line;
    }
  }

  if (!location) {
    const locMatch = headerText.match(/\b([A-Z][a-z]+(?:\s[A-Z][a-z]+)?,\s*(?:[A-Z]{2}|[A-Z][a-z]+))\b/);
    if (locMatch) location = locMatch[1];
  }

  const summaryText = buckets.summary
    .map((l) => stripBullet(l))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();

  const customSections = customBuckets
    .filter((b) => b.lines.length > 0)
    .map((b) => ({
      id: createId("cs"),
      title: b.title,
      items: b.lines.map((l) => ({
        id: createId("ci"),
        heading: stripBullet(l),
        subheading: "",
        date: "",
        details: [],
      })),
    }));

  return normalizeResumeData({
    basics: {
      fullName,
      headline,
      email: contacts.email,
      phone: contacts.phone,
      location,
      website: contacts.website,
      linkedin: contacts.linkedin,
      github: contacts.github,
      summary: summaryText,
    },
    experience: parseExperienceSection(buckets.experience),
    education: parseEducationSection(buckets.education),
    skills: parseSkillsSection(buckets.skills),
    projects: parseProjectsSection(buckets.projects),
    certifications: parseCertificationsSection(buckets.certifications),
    languages: parseLanguagesSection(buckets.languages),
    customSections,
  });
}
