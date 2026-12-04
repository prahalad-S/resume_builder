import { get, set, del } from "idb-keyval";
import { SAMPLE_RESUME, normalizeResumeData, type ResumeData } from "@/lib/schemas/resume";
import { normalizeDesignSpec, type DesignSpec } from "@/lib/schemas/design";
import { DEFAULT_DESIGN } from "@/lib/presets";

const DRAFTS_KEY = "minimalist_resume_drafts_v1";
const ACTIVE_ID_KEY = "minimalist_resume_active_id_v1";

export interface ResumeDraft {
  id: string;
  title: string;
  updatedAt: string;
  resume: ResumeData;
  design: DesignSpec;
}

export interface DraftAssets {
  photoDataUrl: string | null;
  referenceImageDataUrl: string | null;
  referenceFileName: string | null;
}

function assetKey(draftId: string, kind: "photo" | "reference" | "refName") {
  return `resume_asset_${draftId}_${kind}`;
}

export function createInitialDraft(): ResumeDraft {
  return {
    id: "draft_default",
    title: "Elena Vance — Minimalist Resume",
    updatedAt: new Date().toISOString(),
    resume: SAMPLE_RESUME,
    design: DEFAULT_DESIGN,
  };
}

export function loadDrafts(): ResumeDraft[] {
  if (typeof window === "undefined") return [createInitialDraft()];
  try {
    const raw = window.localStorage.getItem(DRAFTS_KEY);
    if (!raw) {
      const initial = [createInitialDraft()];
      saveDrafts(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as unknown[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const initial = [createInitialDraft()];
      saveDrafts(initial);
      return initial;
    }
    return parsed.map((d) => {
      const o = d as Partial<ResumeDraft>;
      return {
        id: typeof o.id === "string" && o.id ? o.id : `draft_${Date.now()}`,
        title: typeof o.title === "string" && o.title ? o.title : "Untitled Resume",
        updatedAt: typeof o.updatedAt === "string" ? o.updatedAt : new Date().toISOString(),
        resume: normalizeResumeData(o.resume),
        design: normalizeDesignSpec(o.design, DEFAULT_DESIGN),
      };
    });
  } catch {
    return [createInitialDraft()];
  }
}

export function saveDrafts(drafts: ResumeDraft[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts));
  } catch (err) {
    console.warn("Failed to save drafts to localStorage:", err);
  }
}

export function loadActiveDraftId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function saveActiveDraftId(id: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACTIVE_ID_KEY, id);
  } catch {
    // ignore storage errors
  }
}

export async function loadDraftAssets(draftId: string): Promise<DraftAssets> {
  if (typeof window === "undefined") {
    return { photoDataUrl: null, referenceImageDataUrl: null, referenceFileName: null };
  }
  try {
    const [photoDataUrl, referenceImageDataUrl, referenceFileName] = await Promise.all([
      get<string | null>(assetKey(draftId, "photo")),
      get<string | null>(assetKey(draftId, "reference")),
      get<string | null>(assetKey(draftId, "refName")),
    ]);
    return {
      photoDataUrl: photoDataUrl ?? null,
      referenceImageDataUrl: referenceImageDataUrl ?? null,
      referenceFileName: referenceFileName ?? null,
    };
  } catch {
    return { photoDataUrl: null, referenceImageDataUrl: null, referenceFileName: null };
  }
}

export async function saveDraftPhoto(draftId: string, dataUrl: string | null): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (dataUrl) {
      await set(assetKey(draftId, "photo"), dataUrl);
    } else {
      await del(assetKey(draftId, "photo"));
    }
  } catch (err) {
    console.warn("Failed to persist photo in IndexedDB:", err);
  }
}

export async function saveDraftReference(
  draftId: string,
  dataUrl: string | null,
  fileName: string | null
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (dataUrl) {
      await set(assetKey(draftId, "reference"), dataUrl);
      await set(assetKey(draftId, "refName"), fileName ?? "reference");
    } else {
      await del(assetKey(draftId, "reference"));
      await del(assetKey(draftId, "refName"));
    }
  } catch (err) {
    console.warn("Failed to persist reference in IndexedDB:", err);
  }
}

export async function deleteDraftAssets(draftId: string): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await Promise.all([
      del(assetKey(draftId, "photo")),
      del(assetKey(draftId, "reference")),
      del(assetKey(draftId, "refName")),
    ]);
  } catch {
    // ignore
  }
}
