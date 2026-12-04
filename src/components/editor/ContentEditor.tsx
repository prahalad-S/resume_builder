"use client";

import React, { useState, useEffect } from "react";
import {
  Plus,
  Trash2,
  ChevronDown,
  ChevronRight,
  User,
  Briefcase,
  GraduationCap,
  Wrench,
  FolderGit2,
  Award,
  Languages,
  Layers,
  ArrowUp,
  ArrowDown,
  Sparkles,
  Loader2,
} from "lucide-react";
import {
  createId,
  type ResumeData,
  type ExperienceItem,
  type EducationItem,
  type SkillGroup,
  type ProjectItem,
  type CertificationItem,
  type LanguageItem,
  type CustomSection,
} from "@/lib/schemas/resume";
import { polishBulletsLocally, polishSummaryLocally } from "@/lib/local/localTextPolisher";
import type { EngineMode } from "@/components/upload/UploadModals";

interface ContentEditorProps {
  resume: ResumeData;
  engineMode: EngineMode;
  onChange: (next: ResumeData) => void;
  focusedSection?: string | null;
  onNotify?: (msg: string) => void;
}

const SESSION_KEY_STORAGE = "kanso_session_gemini_key";

const inputCls =
  "w-full rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-2.5 py-1.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-zinc-900 dark:focus:border-zinc-400 focus:outline-none transition-colors";
const labelCls = "block text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1";

function moveArrayItem<T>(list: T[], idx: number, dir: -1 | 1): T[] {
  const target = idx + dir;
  if (target < 0 || target >= list.length) return list;
  const next = [...list];
  [next[idx], next[target]] = [next[target], next[idx]];
  return next;
}

function AccordionSection({
  title,
  icon,
  count,
  open,
  onToggle,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  count?: number;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full flex items-center justify-between px-3.5 py-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/70 transition-colors"
      >
        <div className="flex items-center gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
          <span className="text-zinc-500 dark:text-zinc-400">{icon}</span>
          <span>{title}</span>
          {typeof count === "number" && (
            <span className="text-[11px] font-normal text-zinc-400 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded-full">
              {count}
            </span>
          )}
        </div>
        {open ? (
          <ChevronDown className="w-4 h-4 text-zinc-400" />
        ) : (
          <ChevronRight className="w-4 h-4 text-zinc-400" />
        )}
      </button>
      {open && (
        <div className="px-3.5 pb-4 pt-1 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
          {children}
        </div>
      )}
    </div>
  );
}

export function ContentEditor({
  resume,
  engineMode,
  onChange,
  focusedSection,
  onNotify,
}: ContentEditorProps) {
  const [openKey, setOpenKey] = useState<string>("basics");
  const [polishingId, setPolishingId] = useState<string | null>(null);

  useEffect(() => {
    if (!focusedSection) return;
    if (focusedSection === "summary" || focusedSection === "basics") {
      setOpenKey("basics");
    } else {
      setOpenKey(focusedSection);
    }
  }, [focusedSection]);

  const toggle = (key: string) => setOpenKey((prev) => (prev === key ? "" : key));

  const updateBasics = (patch: Partial<ResumeData["basics"]>) => {
    onChange({ ...resume, basics: { ...resume.basics, ...patch } });
  };

  const updateExperience = (idx: number, patch: Partial<ExperienceItem>) => {
    const next = [...resume.experience];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...resume, experience: next });
  };

  const updateEducation = (idx: number, patch: Partial<EducationItem>) => {
    const next = [...resume.education];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...resume, education: next });
  };

  const updateSkill = (idx: number, patch: Partial<SkillGroup>) => {
    const next = [...resume.skills];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...resume, skills: next });
  };

  const updateProject = (idx: number, patch: Partial<ProjectItem>) => {
    const next = [...resume.projects];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...resume, projects: next });
  };

  const updateCert = (idx: number, patch: Partial<CertificationItem>) => {
    const next = [...resume.certifications];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...resume, certifications: next });
  };

  const updateLang = (idx: number, patch: Partial<LanguageItem>) => {
    const next = [...resume.languages];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...resume, languages: next });
  };

  const updateCustomSection = (idx: number, patch: Partial<CustomSection>) => {
    const next = [...resume.customSections];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...resume, customSections: next });
  };

  const polishSummary = async () => {
    if (!resume.basics.summary.trim()) return;
    if (engineMode === "local") {
      updateBasics({ summary: polishSummaryLocally(resume.basics.summary) });
      onNotify?.("Summary polished locally (Ctrl+Z to undo)");
      return;
    }

    setPolishingId("summary");
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const key =
        typeof window !== "undefined" ? window.sessionStorage.getItem(SESSION_KEY_STORAGE) : null;
      if (key) headers["x-gemini-api-key"] = key;

      const res = await fetch("/api/polish-text", {
        method: "POST",
        headers,
        body: JSON.stringify({
          kind: "summary",
          mode: engineMode,
          text: resume.basics.summary,
          context: resume.basics.headline,
        }),
      });
      const data = (await res.json()) as { text?: string; notice?: string; error?: string };
      if (!res.ok || !data.text) throw new Error(data.error || "Polish failed");
      updateBasics({ summary: data.text });
      onNotify?.(data.notice || "Summary polished (Ctrl+Z to undo)");
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : "Could not polish summary");
    } finally {
      setPolishingId(null);
    }
  };

  const polishExperience = async (idx: number) => {
    const exp = resume.experience[idx];
    if (!exp || exp.bullets.filter((b) => b.trim()).length === 0) return;
    if (engineMode === "local") {
      updateExperience(idx, { bullets: polishBulletsLocally(exp.bullets) });
      onNotify?.("Bullets polished locally (Ctrl+Z to undo)");
      return;
    }

    setPolishingId(exp.id);
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      const key =
        typeof window !== "undefined" ? window.sessionStorage.getItem(SESSION_KEY_STORAGE) : null;
      if (key) headers["x-gemini-api-key"] = key;

      const res = await fetch("/api/polish-text", {
        method: "POST",
        headers,
        body: JSON.stringify({
          kind: "bullets",
          mode: engineMode,
          bullets: exp.bullets,
          context: [exp.role, exp.company].filter(Boolean).join(" at "),
        }),
      });
      const data = (await res.json()) as { bullets?: string[]; notice?: string; error?: string };
      if (!res.ok || !data.bullets) throw new Error(data.error || "Polish failed");
      updateExperience(idx, { bullets: data.bullets });
      onNotify?.(data.notice || "Bullets polished (Ctrl+Z to undo)");
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : "Could not polish bullets");
    } finally {
      setPolishingId(null);
    }
  };

  return (
    <div className="space-y-2.5 pb-8">
      {/* Basics & Summary */}
      <AccordionSection
        title="Personal Info & Summary"
        icon={<User className="w-4 h-4" />}
        open={openKey === "basics"}
        onToggle={() => toggle("basics")}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
          <div className="sm:col-span-2">
            <label className={labelCls}>Full Name</label>
            <input
              className={inputCls}
              value={resume.basics.fullName}
              onChange={(e) => updateBasics({ fullName: e.target.value })}
              placeholder="Elena Vance"
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Headline / Role</label>
            <input
              className={inputCls}
              value={resume.basics.headline}
              onChange={(e) => updateBasics({ headline: e.target.value })}
              placeholder="Senior Product Designer"
            />
          </div>
          <div>
            <label className={labelCls}>Email</label>
            <input
              className={inputCls}
              value={resume.basics.email}
              onChange={(e) => updateBasics({ email: e.target.value })}
              placeholder="name@example.com"
            />
          </div>
          <div>
            <label className={labelCls}>Phone</label>
            <input
              className={inputCls}
              value={resume.basics.phone}
              onChange={(e) => updateBasics({ phone: e.target.value })}
              placeholder="+1 (415) 555-0194"
            />
          </div>
          <div>
            <label className={labelCls}>Location</label>
            <input
              className={inputCls}
              value={resume.basics.location}
              onChange={(e) => updateBasics({ location: e.target.value })}
              placeholder="San Francisco, CA"
            />
          </div>
          <div>
            <label className={labelCls}>Website / Portfolio</label>
            <input
              className={inputCls}
              value={resume.basics.website}
              onChange={(e) => updateBasics({ website: e.target.value })}
              placeholder="yourportfolio.com"
            />
          </div>
          <div>
            <label className={labelCls}>LinkedIn</label>
            <input
              className={inputCls}
              value={resume.basics.linkedin}
              onChange={(e) => updateBasics({ linkedin: e.target.value })}
              placeholder="linkedin.com/in/username"
            />
          </div>
          <div>
            <label className={labelCls}>GitHub</label>
            <input
              className={inputCls}
              value={resume.basics.github}
              onChange={(e) => updateBasics({ github: e.target.value })}
              placeholder="github.com/username"
            />
          </div>
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                Professional Summary
              </label>
              <button
                type="button"
                disabled={polishingId === "summary" || !resume.basics.summary.trim()}
                onClick={polishSummary}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
                title="Tighten summary with AI (preserves all facts)"
              >
                {polishingId === "summary" ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                Polish
              </button>
            </div>
            <textarea
              rows={3}
              className={inputCls}
              value={resume.basics.summary}
              onChange={(e) => updateBasics({ summary: e.target.value })}
              placeholder="Concise 2–3 sentence overview of your background and impact..."
            />
          </div>
        </div>
      </AccordionSection>

      {/* Experience */}
      <AccordionSection
        title="Experience"
        icon={<Briefcase className="w-4 h-4" />}
        count={resume.experience.length}
        open={openKey === "experience"}
        onToggle={() => toggle("experience")}
      >
        <div className="space-y-3 pt-2">
          {resume.experience.map((exp, idx) => (
            <div key={exp.id} className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/60 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200 truncate">
                  {exp.role || exp.company || `Position ${idx + 1}`}
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() =>
                      onChange({
                        ...resume,
                        experience: moveArrayItem(resume.experience, idx, -1),
                      })
                    }
                    className="text-zinc-400 hover:text-zinc-900 disabled:opacity-25 p-1"
                    title="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === resume.experience.length - 1}
                    onClick={() =>
                      onChange({
                        ...resume,
                        experience: moveArrayItem(resume.experience, idx, 1),
                      })
                    }
                    className="text-zinc-400 hover:text-zinc-900 disabled:opacity-25 p-1"
                    title="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...resume,
                        experience: resume.experience.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1"
                    title="Remove role"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  className={inputCls}
                  value={exp.role}
                  onChange={(e) => updateExperience(idx, { role: e.target.value })}
                  placeholder="Job Title"
                />
                <input
                  className={inputCls}
                  value={exp.company}
                  onChange={(e) => updateExperience(idx, { company: e.target.value })}
                  placeholder="Company"
                />
                <input
                  className={inputCls}
                  value={exp.startDate}
                  onChange={(e) => updateExperience(idx, { startDate: e.target.value })}
                  placeholder="Start (e.g. 2022)"
                />
                <input
                  className={inputCls}
                  value={exp.endDate}
                  onChange={(e) =>
                    updateExperience(idx, {
                      endDate: e.target.value,
                      current: e.target.value.toLowerCase() === "present",
                    })
                  }
                  placeholder="End (or Present)"
                />
                <input
                  className={`${inputCls} col-span-2`}
                  value={exp.location}
                  onChange={(e) => updateExperience(idx, { location: e.target.value })}
                  placeholder="Location (e.g. Remote / New York, NY)"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                    Bullet Points (one per line)
                  </label>
                  <button
                    type="button"
                    disabled={
                      polishingId === exp.id ||
                      exp.bullets.filter((b) => b.trim()).length === 0
                    }
                    onClick={() => polishExperience(idx)}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 disabled:opacity-40"
                    title="Tighten bullets with AI (preserves facts & metrics)"
                  >
                    {polishingId === exp.id ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Sparkles className="w-3 h-3" />
                    )}
                    Polish
                  </button>
                </div>
                <textarea
                  rows={4}
                  className={inputCls}
                  value={exp.bullets.join("\n")}
                  onChange={(e) =>
                    updateExperience(idx, {
                      bullets: e.target.value.split("\n"),
                    })
                  }
                  placeholder="Led redesign that increased conversion by 28%..."
                />
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() =>
              onChange({
                ...resume,
                experience: [
                  ...resume.experience,
                  {
                    id: createId("exp"),
                    company: "",
                    role: "",
                    location: "",
                    startDate: "",
                    endDate: "Present",
                    current: true,
                    bullets: [""],
                  },
                ],
              })
            }
            className="w-full flex items-center justify-center gap-1.5 rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:border-zinc-900 dark:hover:border-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Experience
          </button>
        </div>
      </AccordionSection>

      {/* Education */}
      <AccordionSection
        title="Education"
        icon={<GraduationCap className="w-4 h-4" />}
        count={resume.education.length}
        open={openKey === "education"}
        onToggle={() => toggle("education")}
      >
        <div className="space-y-3 pt-2">
          {resume.education.map((edu, idx) => (
            <div key={edu.id} className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/60 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200 truncate">
                  {edu.institution || `Education ${idx + 1}`}
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() =>
                      onChange({
                        ...resume,
                        education: moveArrayItem(resume.education, idx, -1),
                      })
                    }
                    className="text-zinc-400 hover:text-zinc-900 disabled:opacity-25 p-1"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === resume.education.length - 1}
                    onClick={() =>
                      onChange({
                        ...resume,
                        education: moveArrayItem(resume.education, idx, 1),
                      })
                    }
                    className="text-zinc-400 hover:text-zinc-900 disabled:opacity-25 p-1"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...resume,
                        education: resume.education.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  className={`${inputCls} col-span-2`}
                  value={edu.institution}
                  onChange={(e) => updateEducation(idx, { institution: e.target.value })}
                  placeholder="University / Institution"
                />
                <input
                  className={inputCls}
                  value={edu.degree}
                  onChange={(e) => updateEducation(idx, { degree: e.target.value })}
                  placeholder="Degree (e.g. B.S.)"
                />
                <input
                  className={inputCls}
                  value={edu.field}
                  onChange={(e) => updateEducation(idx, { field: e.target.value })}
                  placeholder="Field of Study"
                />
                <input
                  className={inputCls}
                  value={edu.startDate}
                  onChange={(e) => updateEducation(idx, { startDate: e.target.value })}
                  placeholder="Start Year"
                />
                <input
                  className={inputCls}
                  value={edu.endDate}
                  onChange={(e) => updateEducation(idx, { endDate: e.target.value })}
                  placeholder="End Year"
                />
                <input
                  className={inputCls}
                  value={edu.gpa}
                  onChange={(e) => updateEducation(idx, { gpa: e.target.value })}
                  placeholder="GPA (optional)"
                />
                <input
                  className={inputCls}
                  value={edu.location}
                  onChange={(e) => updateEducation(idx, { location: e.target.value })}
                  placeholder="Location"
                />
              </div>
              <div>
                <label className={labelCls}>Highlights (one per line)</label>
                <textarea
                  rows={2}
                  className={inputCls}
                  value={edu.highlights.join("\n")}
                  onChange={(e) =>
                    updateEducation(idx, { highlights: e.target.value.split("\n") })
                  }
                  placeholder="Dean's List, relevant coursework..."
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...resume,
                education: [
                  ...resume.education,
                  {
                    id: createId("edu"),
                    institution: "",
                    degree: "",
                    field: "",
                    location: "",
                    startDate: "",
                    endDate: "",
                    gpa: "",
                    highlights: [],
                  },
                ],
              })
            }
            className="w-full flex items-center justify-center gap-1.5 rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:border-zinc-900 dark:hover:border-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Education
          </button>
        </div>
      </AccordionSection>

      {/* Skills */}
      <AccordionSection
        title="Skills"
        icon={<Wrench className="w-4 h-4" />}
        count={resume.skills.length}
        open={openKey === "skills"}
        onToggle={() => toggle("skills")}
      >
        <div className="space-y-2.5 pt-2">
          {resume.skills.map((group, idx) => (
            <div key={group.id} className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/60 p-3 space-y-2">
              <div className="flex items-center gap-1.5">
                <input
                  className={inputCls}
                  value={group.category}
                  onChange={(e) => updateSkill(idx, { category: e.target.value })}
                  placeholder="Category (e.g. Frontend, Design)"
                />
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() =>
                    onChange({ ...resume, skills: moveArrayItem(resume.skills, idx, -1) })
                  }
                  className="text-zinc-400 hover:text-zinc-900 disabled:opacity-25 p-1"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === resume.skills.length - 1}
                  onClick={() =>
                    onChange({ ...resume, skills: moveArrayItem(resume.skills, idx, 1) })
                  }
                  className="text-zinc-400 hover:text-zinc-900 disabled:opacity-25 p-1"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...resume,
                      skills: resume.skills.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-zinc-400 hover:text-red-600 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div>
                <label className={labelCls}>Skills (comma separated)</label>
                <input
                  className={inputCls}
                  value={group.items.join(", ")}
                  onChange={(e) =>
                    updateSkill(idx, {
                      items: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="React, TypeScript, Figma, SQL"
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...resume,
                skills: [
                  ...resume.skills,
                  { id: createId("sk"), category: "Skills", items: [] },
                ],
              })
            }
            className="w-full flex items-center justify-center gap-1.5 rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:border-zinc-900 dark:hover:border-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Skill Group
          </button>
        </div>
      </AccordionSection>

      {/* Projects */}
      <AccordionSection
        title="Projects"
        icon={<FolderGit2 className="w-4 h-4" />}
        count={resume.projects.length}
        open={openKey === "projects"}
        onToggle={() => toggle("projects")}
      >
        <div className="space-y-3 pt-2">
          {resume.projects.map((proj, idx) => (
            <div key={proj.id} className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/60 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-200 truncate">
                  {proj.name || `Project ${idx + 1}`}
                </span>
                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() =>
                      onChange({ ...resume, projects: moveArrayItem(resume.projects, idx, -1) })
                    }
                    className="text-zinc-400 hover:text-zinc-900 disabled:opacity-25 p-1"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === resume.projects.length - 1}
                    onClick={() =>
                      onChange({ ...resume, projects: moveArrayItem(resume.projects, idx, 1) })
                    }
                    className="text-zinc-400 hover:text-zinc-900 disabled:opacity-25 p-1"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...resume,
                        projects: resume.projects.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  className={inputCls}
                  value={proj.name}
                  onChange={(e) => updateProject(idx, { name: e.target.value })}
                  placeholder="Project Name"
                />
                <input
                  className={inputCls}
                  value={proj.date}
                  onChange={(e) => updateProject(idx, { date: e.target.value })}
                  placeholder="Year / Date"
                />
                <input
                  className={inputCls}
                  value={proj.role}
                  onChange={(e) => updateProject(idx, { role: e.target.value })}
                  placeholder="Role (optional)"
                />
                <input
                  className={inputCls}
                  value={proj.url}
                  onChange={(e) => updateProject(idx, { url: e.target.value })}
                  placeholder="Link (optional)"
                />
                <input
                  className={`${inputCls} col-span-2`}
                  value={proj.technologies.join(", ")}
                  onChange={(e) =>
                    updateProject(idx, {
                      technologies: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="Tech stack (comma separated)"
                />
              </div>
              <textarea
                rows={3}
                className={inputCls}
                value={proj.bullets.join("\n")}
                onChange={(e) =>
                  updateProject(idx, { bullets: e.target.value.split("\n") })
                }
                placeholder="Key outcomes (one per line)"
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...resume,
                projects: [
                  ...resume.projects,
                  {
                    id: createId("proj"),
                    name: "",
                    role: "",
                    url: "",
                    date: "",
                    technologies: [],
                    bullets: [""],
                  },
                ],
              })
            }
            className="w-full flex items-center justify-center gap-1.5 rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:border-zinc-900 dark:hover:border-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Project
          </button>
        </div>
      </AccordionSection>

      {/* Certifications */}
      <AccordionSection
        title="Certifications"
        icon={<Award className="w-4 h-4" />}
        count={resume.certifications.length}
        open={openKey === "certifications"}
        onToggle={() => toggle("certifications")}
      >
        <div className="space-y-2.5 pt-2">
          {resume.certifications.map((cert, idx) => (
            <div key={cert.id} className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/60 p-3 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  className={inputCls}
                  value={cert.name}
                  onChange={(e) => updateCert(idx, { name: e.target.value })}
                  placeholder="Certification Name"
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...resume,
                      certifications: resume.certifications.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-zinc-400 hover:text-red-600 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  className={inputCls}
                  value={cert.issuer}
                  onChange={(e) => updateCert(idx, { issuer: e.target.value })}
                  placeholder="Issuer"
                />
                <input
                  className={inputCls}
                  value={cert.date}
                  onChange={(e) => updateCert(idx, { date: e.target.value })}
                  placeholder="Date"
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...resume,
                certifications: [
                  ...resume.certifications,
                  { id: createId("cert"), name: "", issuer: "", date: "", url: "" },
                ],
              })
            }
            className="w-full flex items-center justify-center gap-1.5 rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:border-zinc-900 dark:hover:border-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Certification
          </button>
        </div>
      </AccordionSection>

      {/* Languages */}
      <AccordionSection
        title="Languages"
        icon={<Languages className="w-4 h-4" />}
        count={resume.languages.length}
        open={openKey === "languages"}
        onToggle={() => toggle("languages")}
      >
        <div className="space-y-2 pt-2">
          {resume.languages.map((lang, idx) => (
            <div key={lang.id} className="flex items-center gap-2">
              <input
                className={inputCls}
                value={lang.name}
                onChange={(e) => updateLang(idx, { name: e.target.value })}
                placeholder="Language"
              />
              <input
                className={inputCls}
                value={lang.proficiency}
                onChange={(e) => updateLang(idx, { proficiency: e.target.value })}
                placeholder="Proficiency (e.g. Native)"
              />
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...resume,
                    languages: resume.languages.filter((_, i) => i !== idx),
                  })
                }
                className="text-zinc-400 hover:text-red-600 p-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...resume,
                languages: [
                  ...resume.languages,
                  { id: createId("lang"), name: "", proficiency: "" },
                ],
              })
            }
            className="w-full flex items-center justify-center gap-1.5 rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:border-zinc-900 dark:hover:border-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Language
          </button>
        </div>
      </AccordionSection>

      {/* Custom Sections */}
      <AccordionSection
        title="Custom Sections"
        icon={<Layers className="w-4 h-4" />}
        count={resume.customSections.length}
        open={openKey === "custom"}
        onToggle={() => toggle("custom")}
      >
        <div className="space-y-3 pt-2">
          {resume.customSections.map((sec, sIdx) => (
            <div key={sec.id} className="rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-950/60 p-3 space-y-2">
              <div className="flex items-center gap-1.5">
                <input
                  className={inputCls}
                  value={sec.title}
                  onChange={(e) => updateCustomSection(sIdx, { title: e.target.value })}
                  placeholder="Section Title (e.g. Publications, Awards)"
                />
                <button
                  type="button"
                  disabled={sIdx === 0}
                  onClick={() =>
                    onChange({
                      ...resume,
                      customSections: moveArrayItem(resume.customSections, sIdx, -1),
                    })
                  }
                  className="text-zinc-400 hover:text-zinc-900 disabled:opacity-25 p-1"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={sIdx === resume.customSections.length - 1}
                  onClick={() =>
                    onChange({
                      ...resume,
                      customSections: moveArrayItem(resume.customSections, sIdx, 1),
                    })
                  }
                  className="text-zinc-400 hover:text-zinc-900 disabled:opacity-25 p-1"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...resume,
                      customSections: resume.customSections.filter((_, i) => i !== sIdx),
                    })
                  }
                  className="text-zinc-400 hover:text-red-600 p-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              {sec.items.map((item, iIdx) => (
                <div key={item.id} className="rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2 space-y-1.5">
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      className={inputCls}
                      value={item.heading}
                      onChange={(e) => {
                        const items = [...sec.items];
                        items[iIdx] = { ...item, heading: e.target.value };
                        updateCustomSection(sIdx, { items });
                      }}
                      placeholder="Heading"
                    />
                    <input
                      className={inputCls}
                      value={item.date}
                      onChange={(e) => {
                        const items = [...sec.items];
                        items[iIdx] = { ...item, date: e.target.value };
                        updateCustomSection(sIdx, { items });
                      }}
                      placeholder="Date"
                    />
                  </div>
                  <textarea
                    rows={2}
                    className={inputCls}
                    value={item.details.join("\n")}
                    onChange={(e) => {
                      const items = [...sec.items];
                      items[iIdx] = { ...item, details: e.target.value.split("\n") };
                      updateCustomSection(sIdx, { items });
                    }}
                    placeholder="Details (one per line)"
                  />
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  updateCustomSection(sIdx, {
                    items: [
                      ...sec.items,
                      { id: createId("ci"), heading: "", subheading: "", date: "", details: [""] },
                    ],
                  })
                }
                className="text-xs font-medium text-zinc-600 hover:text-zinc-900"
              >
                + Add entry
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              onChange({
                ...resume,
                customSections: [
                  ...resume.customSections,
                  {
                    id: createId("cs"),
                    title: "Awards & Recognition",
                    items: [{ id: createId("ci"), heading: "", subheading: "", date: "", details: [""] }],
                  },
                ],
              })
            }
            className="w-full flex items-center justify-center gap-1.5 rounded-md border border-dashed border-zinc-300 dark:border-zinc-700 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:border-zinc-900 dark:hover:border-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <Plus className="w-3.5 h-3.5" /> Add Custom Section
          </button>
        </div>
      </AccordionSection>
    </div>
  );
}
