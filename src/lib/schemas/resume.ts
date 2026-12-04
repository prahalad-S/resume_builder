import { z } from "zod";

export const SectionIdSchema = z.enum([
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "languages",
  "custom",
]);

export type SectionId = z.infer<typeof SectionIdSchema>;

export const LinkItemSchema = z.object({
  label: z.string().default(""),
  url: z.string().default(""),
});

export const BasicsSchema = z.object({
  fullName: z.string().default(""),
  headline: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  location: z.string().default(""),
  website: z.string().default(""),
  linkedin: z.string().default(""),
  github: z.string().default(""),
  summary: z.string().default(""),
});

export const ExperienceItemSchema = z.object({
  id: z.string(),
  company: z.string().default(""),
  role: z.string().default(""),
  location: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default(""),
  current: z.boolean().default(false),
  bullets: z.array(z.string()).default([]),
});

export const EducationItemSchema = z.object({
  id: z.string(),
  institution: z.string().default(""),
  degree: z.string().default(""),
  field: z.string().default(""),
  location: z.string().default(""),
  startDate: z.string().default(""),
  endDate: z.string().default(""),
  gpa: z.string().default(""),
  highlights: z.array(z.string()).default([]),
});

export const SkillGroupSchema = z.object({
  id: z.string(),
  category: z.string().default(""),
  items: z.array(z.string()).default([]),
});

export const ProjectItemSchema = z.object({
  id: z.string(),
  name: z.string().default(""),
  role: z.string().default(""),
  url: z.string().default(""),
  date: z.string().default(""),
  technologies: z.array(z.string()).default([]),
  bullets: z.array(z.string()).default([]),
});

export const CertificationItemSchema = z.object({
  id: z.string(),
  name: z.string().default(""),
  issuer: z.string().default(""),
  date: z.string().default(""),
  url: z.string().default(""),
});

export const LanguageItemSchema = z.object({
  id: z.string(),
  name: z.string().default(""),
  proficiency: z.string().default(""),
});

export const CustomSectionSchema = z.object({
  id: z.string(),
  title: z.string().default("Additional"),
  items: z
    .array(
      z.object({
        id: z.string(),
        heading: z.string().default(""),
        subheading: z.string().default(""),
        date: z.string().default(""),
        details: z.array(z.string()).default([]),
      })
    )
    .default([]),
});

export const ResumeDataSchema = z.object({
  basics: BasicsSchema,
  experience: z.array(ExperienceItemSchema).default([]),
  education: z.array(EducationItemSchema).default([]),
  skills: z.array(SkillGroupSchema).default([]),
  projects: z.array(ProjectItemSchema).default([]),
  certifications: z.array(CertificationItemSchema).default([]),
  languages: z.array(LanguageItemSchema).default([]),
  customSections: z.array(CustomSectionSchema).default([]),
  sectionTitles: z
    .object({
      summary: z.string().default("Summary"),
      experience: z.string().default("Experience"),
      education: z.string().default("Education"),
      skills: z.string().default("Skills"),
      projects: z.string().default("Projects"),
      certifications: z.string().default("Certifications"),
      languages: z.string().default("Languages"),
    })
    .default({
      summary: "Summary",
      experience: "Experience",
      education: "Education",
      skills: "Skills",
      projects: "Projects",
      certifications: "Certifications",
      languages: "Languages",
    }),
});

export type ResumeData = z.infer<typeof ResumeDataSchema>;
export type ExperienceItem = z.infer<typeof ExperienceItemSchema>;
export type EducationItem = z.infer<typeof EducationItemSchema>;
export type SkillGroup = z.infer<typeof SkillGroupSchema>;
export type ProjectItem = z.infer<typeof ProjectItemSchema>;
export type CertificationItem = z.infer<typeof CertificationItemSchema>;
export type LanguageItem = z.infer<typeof LanguageItemSchema>;
export type CustomSection = z.infer<typeof CustomSectionSchema>;

export function createId(prefix = "item"): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Normalizes potentially incomplete AI-extracted JSON into a strictly valid ResumeData object.
 */
export function normalizeResumeData(raw: unknown): ResumeData {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const basicsRaw = (input.basics && typeof input.basics === "object"
    ? input.basics
    : {}) as Record<string, unknown>;

  const asString = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const asStringArray = (v: unknown) =>
    Array.isArray(v)
      ? v.map((x) => (typeof x === "string" ? x.trim() : "")).filter(Boolean)
      : [];

  const experience = Array.isArray(input.experience)
    ? input.experience.map((item) => {
        const o = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        return {
          id: asString(o.id) || createId("exp"),
          company: asString(o.company),
          role: asString(o.role),
          location: asString(o.location),
          startDate: asString(o.startDate),
          endDate: asString(o.endDate),
          current: Boolean(o.current),
          bullets: asStringArray(o.bullets),
        };
      })
    : [];

  const education = Array.isArray(input.education)
    ? input.education.map((item) => {
        const o = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        return {
          id: asString(o.id) || createId("edu"),
          institution: asString(o.institution),
          degree: asString(o.degree),
          field: asString(o.field),
          location: asString(o.location),
          startDate: asString(o.startDate),
          endDate: asString(o.endDate),
          gpa: asString(o.gpa),
          highlights: asStringArray(o.highlights),
        };
      })
    : [];

  const skills = Array.isArray(input.skills)
    ? input.skills
        .map((item) => {
          const o = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
          return {
            id: asString(o.id) || createId("sk"),
            category: asString(o.category) || "Core Skills",
            items: asStringArray(o.items),
          };
        })
        .filter((s) => s.items.length > 0)
    : [];

  const projects = Array.isArray(input.projects)
    ? input.projects.map((item) => {
        const o = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        return {
          id: asString(o.id) || createId("proj"),
          name: asString(o.name),
          role: asString(o.role),
          url: asString(o.url),
          date: asString(o.date),
          technologies: asStringArray(o.technologies),
          bullets: asStringArray(o.bullets),
        };
      })
    : [];

  const certifications = Array.isArray(input.certifications)
    ? input.certifications.map((item) => {
        const o = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        return {
          id: asString(o.id) || createId("cert"),
          name: asString(o.name),
          issuer: asString(o.issuer),
          date: asString(o.date),
          url: asString(o.url),
        };
      })
    : [];

  const languages = Array.isArray(input.languages)
    ? input.languages.map((item) => {
        const o = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
        return {
          id: asString(o.id) || createId("lang"),
          name: asString(o.name),
          proficiency: asString(o.proficiency),
        };
      })
    : [];

  const customSections = Array.isArray(input.customSections)
    ? input.customSections.map((sec) => {
        const s = (sec && typeof sec === "object" ? sec : {}) as Record<string, unknown>;
        const items = Array.isArray(s.items)
          ? s.items.map((it) => {
              const o = (it && typeof it === "object" ? it : {}) as Record<string, unknown>;
              return {
                id: asString(o.id) || createId("ci"),
                heading: asString(o.heading),
                subheading: asString(o.subheading),
                date: asString(o.date),
                details: asStringArray(o.details),
              };
            })
          : [];
        return {
          id: asString(s.id) || createId("cs"),
          title: asString(s.title) || "Additional",
          items,
        };
      })
    : [];

  const titlesRaw = (input.sectionTitles && typeof input.sectionTitles === "object"
    ? input.sectionTitles
    : {}) as Record<string, unknown>;

  return ResumeDataSchema.parse({
    basics: {
      fullName: asString(basicsRaw.fullName),
      headline: asString(basicsRaw.headline),
      email: asString(basicsRaw.email),
      phone: asString(basicsRaw.phone),
      location: asString(basicsRaw.location),
      website: asString(basicsRaw.website),
      linkedin: asString(basicsRaw.linkedin),
      github: asString(basicsRaw.github),
      summary: asString(basicsRaw.summary),
    },
    experience,
    education,
    skills,
    projects,
    certifications,
    languages,
    customSections,
    sectionTitles: {
      summary: asString(titlesRaw.summary) || "Summary",
      experience: asString(titlesRaw.experience) || "Experience",
      education: asString(titlesRaw.education) || "Education",
      skills: asString(titlesRaw.skills) || "Skills",
      projects: asString(titlesRaw.projects) || "Projects",
      certifications: asString(titlesRaw.certifications) || "Certifications",
      languages: asString(titlesRaw.languages) || "Languages",
    },
  });
}

export const SAMPLE_RESUME: ResumeData = {
  basics: {
    fullName: "Elena Vance",
    headline: "Senior Product Designer & Design Systems Lead",
    email: "elena.vance@example.com",
    phone: "+1 (415) 555-0194",
    location: "San Francisco, CA",
    website: "elenavance.design",
    linkedin: "linkedin.com/in/elenavance",
    github: "github.com/elenavance",
    summary:
      "Product designer with 8+ years crafting minimalist SaaS interfaces and scalable design systems. Focused on clarity, typographic precision, and measurable workflow simplification across web and mobile products.",
  },
  experience: [
    {
      id: "exp_1",
      company: "Linearity Labs",
      role: "Staff Product Designer",
      location: "San Francisco, CA",
      startDate: "2022",
      endDate: "Present",
      current: true,
      bullets: [
        "Led the redesign of the core document workspace, reducing time-to-first-export by 41% across 180k monthly active users.",
        "Architected a unified Figma-to-React token system adopted by 6 product squads, cutting UI regression bugs by 54%.",
        "Partnered directly with engineering leadership to establish accessibility standards (WCAG 2.1 AA) across all core flows.",
      ],
    },
    {
      id: "exp_2",
      company: "Northstar Cloud",
      role: "Senior Product Designer",
      location: "Seattle, WA",
      startDate: "2019",
      endDate: "2022",
      current: false,
      bullets: [
        "Designed end-to-end analytics dashboards and real-time alerting workflows for enterprise DevOps teams.",
        "Conducted 60+ contextual inquiry sessions that informed a streamlined onboarding flow, lifting 14-day retention by 19%.",
        "Mentored 4 mid-level designers and facilitated weekly cross-functional design critiques.",
      ],
    },
    {
      id: "exp_3",
      company: "Studio Kanso",
      role: "Product Designer",
      location: "New York, NY",
      startDate: "2017",
      endDate: "2019",
      current: false,
      bullets: [
        "Delivered responsive web applications and brand typography guidelines for 12 early-stage B2B startups.",
        "Built interactive prototypes in React and Framer to validate complex editor interactions prior to engineering handoff.",
      ],
    },
  ],
  education: [
    {
      id: "edu_1",
      institution: "Rhode Island School of Design",
      degree: "B.F.A.",
      field: "Graphic & Interaction Design",
      location: "Providence, RI",
      startDate: "2013",
      endDate: "2017",
      gpa: "3.9",
      highlights: ["Senior Thesis Honor Roll — Digital Typography Systems"],
    },
  ],
  skills: [
    {
      id: "sk_1",
      category: "Design",
      items: ["Design Systems", "UI/UX Architecture", "Typography", "Prototyping", "Accessibility"],
    },
    {
      id: "sk_2",
      category: "Tools & Code",
      items: ["Figma", "React", "TypeScript", "Tailwind CSS", "CSS Grid", "Framer"],
    },
  ],
  projects: [
    {
      id: "proj_1",
      name: "Kanso UI Token Kit",
      role: "Creator & Maintainer",
      url: "github.com/elenavance/kanso-tokens",
      date: "2024",
      technologies: ["TypeScript", "CSS Variables", "Figma API"],
      bullets: [
        "Open-source minimalist typography and spacing token generator with 2.4k GitHub stars.",
      ],
    },
  ],
  certifications: [
    {
      id: "cert_1",
      name: "W3C Web Accessibility Specialist (WAS)",
      issuer: "IAAP",
      date: "2023",
      url: "",
    },
  ],
  languages: [
    { id: "lang_1", name: "English", proficiency: "Native" },
    { id: "lang_2", name: "French", proficiency: "Professional" },
  ],
  customSections: [],
  sectionTitles: {
    summary: "Summary",
    experience: "Experience",
    education: "Education",
    skills: "Skills",
    projects: "Selected Projects",
    certifications: "Certifications",
    languages: "Languages",
  },
};
