"use client";

import React, { useState, useEffect, useCallback, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  FileText,
  Palette,
  Camera,
  Upload,
  Sparkles,
  Download,
  FileDown,
  ZoomIn,
  ZoomOut,
  Plus,
  Copy,
  Trash2,
  Loader2,
  Check,
  Columns2,
  Printer,
  ChevronDown,
  Undo2,
  Redo2,
  Minimize2,
  HardDriveDownload,
  HardDriveUpload,
  Cpu,
  LayoutGrid,
} from "lucide-react";
import { PaginatedResumePreview } from "@/components/resume/PaginatedResumePreview";
import { ContentEditor } from "@/components/editor/ContentEditor";
import { DesignEditor } from "@/components/editor/DesignEditor";
import { PhotoEditor, renderShapedPhotoForWord } from "@/components/editor/PhotoEditor";
import { TemplateGalleryModal } from "@/components/templates/TemplateGalleryModal";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import {
  ResumeUploadModal,
  ReferenceUploadModal,
  type EngineMode,
  type ReferenceApplyScope,
} from "@/components/upload/UploadModals";
import {
  SAMPLE_RESUME,
  normalizeResumeData,
  type ResumeData,
  type SectionId,
} from "@/lib/schemas/resume";
import { normalizeDesignSpec, type DesignSpec } from "@/lib/schemas/design";
import { DEFAULT_DESIGN } from "@/lib/presets";
import {
  loadDrafts,
  saveDrafts,
  loadActiveDraftId,
  saveActiveDraftId,
  loadDraftAssets,
  saveDraftPhoto,
  saveDraftReference,
  deleteDraftAssets,
  createInitialDraft,
  type ResumeDraft,
} from "@/lib/storage/localStore";

type StudioTab = "content" | "design" | "photo";

interface Snapshot {
  resume: ResumeData;
  design: DesignSpec;
}

const MAX_HISTORY = 50;
const ENGINE_MODE_STORAGE = "kanso_engine_mode_v1";

function StudioInner() {
  const searchParams = useSearchParams();
  const backupInputRef = useRef<HTMLInputElement>(null);

  const [hydrated, setHydrated] = useState(false);
  const [engineMode, setEngineMode] = useState<EngineMode>("local");
  const [drafts, setDrafts] = useState<ResumeDraft[]>([]);
  const [activeId, setActiveId] = useState<string>("draft_default");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [referenceImageDataUrl, setReferenceImageDataUrl] = useState<string | null>(null);
  const [referenceFileName, setReferenceFileName] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<StudioTab>("content");
  const [focusedSection, setFocusedSection] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(0.78);
  const [sheetHeightPx, setSheetHeightPx] = useState<number>(1123);
  const [pageCount, setPageCount] = useState<number>(1);

  const [showResumeModal, setShowResumeModal] = useState(false);
  const [showReferenceModal, setShowReferenceModal] = useState(false);
  const [showTemplateGallery, setShowTemplateGallery] = useState(false);
  const [showReferenceCompare, setShowReferenceCompare] = useState(false);
  const [showDraftMenu, setShowDraftMenu] = useState(false);

  const [undoStack, setUndoStack] = useState<Snapshot[]>([]);
  const [redoStack, setRedoStack] = useState<Snapshot[]>([]);

  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  // Hydrate drafts on mount
  useEffect(() => {
    const loaded = loadDrafts();
    const savedActive = loadActiveDraftId();
    const resolvedId =
      savedActive && loaded.some((d) => d.id === savedActive) ? savedActive : loaded[0].id;
    setDrafts(loaded);
    setActiveId(resolvedId);
    try {
      const savedMode = window.localStorage.getItem(ENGINE_MODE_STORAGE);
      if (savedMode === "ai" || savedMode === "local") setEngineMode(savedMode);
    } catch {
      // default to local
    }
    setHydrated(true);

    const action = searchParams.get("action");
    if (action === "upload-resume") setShowResumeModal(true);
    if (action === "upload-reference") {
      setActiveTab("design");
      setShowReferenceModal(true);
    }
  }, [searchParams]);

  // Load IndexedDB assets and reset undo/redo when switching drafts
  useEffect(() => {
    if (!hydrated || !activeId) return;
    let cancelled = false;
    setUndoStack([]);
    setRedoStack([]);
    loadDraftAssets(activeId).then((assets) => {
      if (cancelled) return;
      setPhotoDataUrl(assets.photoDataUrl);
      setReferenceImageDataUrl(assets.referenceImageDataUrl);
      setReferenceFileName(assets.referenceFileName);
    });
    saveActiveDraftId(activeId);
    return () => {
      cancelled = true;
    };
  }, [activeId, hydrated]);

  const activeDraft =
    drafts.find((d) => d.id === activeId) ?? drafts[0] ?? createInitialDraft();

  const handleMetricsChange = useCallback(
    (metrics: { totalHeightPx: number; pageCount: number }) => {
      setSheetHeightPx(metrics.totalHeightPx);
      setPageCount(metrics.pageCount);
    },
    []
  );

  const updateActiveDraft = useCallback(
    (updater: (draft: ResumeDraft) => ResumeDraft, recordHistory = true) => {
      setDrafts((prev) => {
        const current = prev.find((d) => d.id === activeId);
        if (recordHistory && current) {
          setUndoStack((stack) => [
            ...stack.slice(-(MAX_HISTORY - 1)),
            { resume: current.resume, design: current.design },
          ]);
          setRedoStack([]);
        }
        const next = prev.map((d) => (d.id === activeId ? updater(d) : d));
        saveDrafts(next);
        return next;
      });
    },
    [activeId]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    const currentSnapshot: Snapshot = {
      resume: activeDraft.resume,
      design: activeDraft.design,
    };
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((s) => [...s.slice(-(MAX_HISTORY - 1)), currentSnapshot]);
    updateActiveDraft(
      (d) => ({
        ...d,
        updatedAt: new Date().toISOString(),
        resume: previous.resume,
        design: previous.design,
      }),
      false
    );
    showToast("Undone");
  }, [undoStack, activeDraft, updateActiveDraft, showToast]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const nextSnap = redoStack[redoStack.length - 1];
    const currentSnapshot: Snapshot = {
      resume: activeDraft.resume,
      design: activeDraft.design,
    };
    setRedoStack((s) => s.slice(0, -1));
    setUndoStack((s) => [...s.slice(-(MAX_HISTORY - 1)), currentSnapshot]);
    updateActiveDraft(
      (d) => ({
        ...d,
        updatedAt: new Date().toISOString(),
        resume: nextSnap.resume,
        design: nextSnap.design,
      }),
      false
    );
    showToast("Redone");
  }, [redoStack, activeDraft, updateActiveDraft, showToast]);

  // Global Ctrl+Z / Ctrl+Y shortcuts (when not actively typing in a text field)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isEditingText) return;

      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;

      if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        e.key.toLowerCase() === "y" ||
        (e.key.toLowerCase() === "z" && e.shiftKey)
      ) {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleResumeChange = (nextResume: ResumeData) => {
    updateActiveDraft((d) => ({
      ...d,
      title: nextResume.basics.fullName
        ? `${nextResume.basics.fullName} — Resume`
        : d.title,
      updatedAt: new Date().toISOString(),
      resume: nextResume,
    }));
  };

  const handleDesignChange = (nextDesign: DesignSpec) => {
    updateActiveDraft((d) => ({
      ...d,
      updatedAt: new Date().toISOString(),
      design: nextDesign,
    }));
  };

  const handlePhotoChange = async (nextPhoto: string | null) => {
    setPhotoDataUrl(nextPhoto);
    await saveDraftPhoto(activeId, nextPhoto);
    showToast(nextPhoto ? "Profile photo updated" : "Profile photo removed");
  };

  const handleChangeEngineMode = useCallback(
    (mode: EngineMode) => {
      setEngineMode(mode);
      try {
        window.localStorage.setItem(ENGINE_MODE_STORAGE, mode);
      } catch {
        // ignore
      }
      showToast(
        mode === "local"
          ? "Switched to Local Mode (Zero API · Instant)"
          : "Switched to Gemini AI Mode (Auto-fallback to Local if busy)"
      );
    },
    [showToast]
  );

  const handleParsedResume = async (
    parsed: ResumeData,
    createNewDraftFlag: boolean,
    notice?: string
  ) => {
    if (createNewDraftFlag) {
      const id = `draft_${Date.now()}`;
      const fresh: ResumeDraft = {
        id,
        title: parsed.basics.fullName
          ? `${parsed.basics.fullName} — Resume`
          : `Imported Resume ${drafts.length + 1}`,
        updatedAt: new Date().toISOString(),
        resume: parsed,
        design: activeDraft.design,
      };
      // Carry over uploaded photo & reference image into the new draft so nothing gets lost!
      if (photoDataUrl) {
        await saveDraftPhoto(id, photoDataUrl);
      }
      if (referenceImageDataUrl) {
        await saveDraftReference(id, referenceImageDataUrl, referenceFileName);
      }
      const next = [fresh, ...drafts];
      setDrafts(next);
      saveDrafts(next);
      setActiveId(id);
      setActiveTab("content");
      showToast(notice || "Created new draft from uploaded resume (kept your design & photo)");
    } else {
      handleResumeChange(parsed);
      setActiveTab("content");
      showToast(notice || "Replaced current draft with uploaded resume (Ctrl+Z to undo)");
    }
  };

  const handleExtractedDesign = async (
    extracted: DesignSpec,
    previewUrl: string | null,
    fileName: string,
    applyScope: ReferenceApplyScope,
    notice?: string
  ) => {
    const merged: DesignSpec = normalizeDesignSpec(
      {
        ...extracted,
        palette: applyScope === "layout-only" ? activeDraft.design.palette : extracted.palette,
        photo: {
          ...extracted.photo,
          enabled: photoDataUrl ? true : extracted.photo.enabled,
        },
        extractedNotes:
          applyScope === "layout-only"
            ? "Applied layout & typography from reference (kept your existing color palette)."
            : extracted.extractedNotes,
      },
      activeDraft.design
    );
    handleDesignChange(merged);
    setReferenceImageDataUrl(previewUrl);
    setReferenceFileName(fileName);
    await saveDraftReference(activeId, previewUrl, fileName);
    if (previewUrl) setShowReferenceCompare(true);
    setActiveTab("design");
    showToast(notice || `Applied reference style: ${merged.name} (Ctrl+Z to undo)`);
  };

  const handleSelectSectionOnPreview = (section: SectionId | "basics") => {
    setActiveTab("content");
    setFocusedSection(section);
  };

  const pageWidth = activeDraft.design.pageSize === "Letter" ? 816 : 794;
  const pageHeight = activeDraft.design.pageSize === "Letter" ? 1056 : 1123;

  /**
   * Auto-Fit to 1 Page: dials density & typography proportionally within readable bounds.
   */
  const handleAutoFitOnePage = () => {
    if (sheetHeightPx <= pageHeight + 4) {
      showToast("Already fits on 1 page");
      return;
    }
    const d = activeDraft.design;
    const overflowRatio = sheetHeightPx / pageHeight;
    let nextDensity = d.density;
    let nextBodyPt = d.typography.bodySizePt;
    let nextNamePt = d.typography.nameSizePt;

    if (d.density === "airy") {
      nextDensity = overflowRatio > 1.15 ? "compact" : "balanced";
    } else if (d.density === "balanced") {
      nextDensity = "compact";
    }

    if (d.density === "compact" || overflowRatio > 1.04) {
      const reduction = Math.max(0.3, Math.min(1.3, (overflowRatio - 1) * 4.2));
      nextBodyPt = Math.max(8.5, Number((d.typography.bodySizePt - reduction).toFixed(1)));
      nextNamePt = Math.max(19, Math.round(d.typography.nameSizePt - Math.min(4, reduction * 2.5)));
    }

    handleDesignChange({
      ...d,
      density: nextDensity,
      typography: {
        ...d.typography,
        bodySizePt: nextBodyPt,
        nameSizePt: nextNamePt,
      },
    });
    showToast("Tightened spacing & type to fit 1 page (Ctrl+Z to undo)");
  };

  const createNewDraft = () => {
    const id = `draft_${Date.now()}`;
    const fresh: ResumeDraft = {
      id,
      title: `Untitled Resume ${drafts.length + 1}`,
      updatedAt: new Date().toISOString(),
      resume: SAMPLE_RESUME,
      design: DEFAULT_DESIGN,
    };
    const next = [fresh, ...drafts];
    setDrafts(next);
    saveDrafts(next);
    setActiveId(id);
    setShowDraftMenu(false);
    showToast("Created new resume draft");
  };

  const duplicateDraft = () => {
    const id = `draft_${Date.now()}`;
    const copy: ResumeDraft = {
      ...activeDraft,
      id,
      title: `${activeDraft.title} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    const next = [copy, ...drafts];
    setDrafts(next);
    saveDrafts(next);
    setActiveId(id);
    setShowDraftMenu(false);
    showToast("Duplicated draft");
  };

  const deleteCurrentDraft = async () => {
    if (drafts.length <= 1) return;
    const remaining = drafts.filter((d) => d.id !== activeId);
    setDrafts(remaining);
    saveDrafts(remaining);
    await deleteDraftAssets(activeId);
    setActiveId(remaining[0].id);
    setShowDraftMenu(false);
    showToast("Deleted draft");
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportBackupJson = () => {
    const payload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      title: activeDraft.title,
      resume: activeDraft.resume,
      design: activeDraft.design,
      photoDataUrl,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const base = (activeDraft.resume.basics.fullName || "resume")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "_");
    downloadBlob(blob, `${base}.kanso.json`);
    setShowDraftMenu(false);
    showToast("Exported backup (.kanso.json)");
  };

  const handleImportBackupJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        title?: string;
        resume?: unknown;
        design?: unknown;
        photoDataUrl?: string | null;
      };
      const id = `draft_${Date.now()}`;
      const resume = normalizeResumeData(parsed.resume);
      const design = normalizeDesignSpec(parsed.design, DEFAULT_DESIGN);
      const imported: ResumeDraft = {
        id,
        title: parsed.title || `${resume.basics.fullName || "Imported"} — Backup`,
        updatedAt: new Date().toISOString(),
        resume,
        design,
      };
      const next = [imported, ...drafts];
      setDrafts(next);
      saveDrafts(next);
      if (typeof parsed.photoDataUrl === "string" && parsed.photoDataUrl.startsWith("data:image/")) {
        await saveDraftPhoto(id, parsed.photoDataUrl);
      }
      setActiveId(id);
      setShowDraftMenu(false);
      showToast("Imported resume backup");
    } catch {
      showToast("Invalid backup JSON file");
    }
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const res = await fetch("/api/export/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume: activeDraft.resume,
          design: activeDraft.design,
          photoDataUrl,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || "PDF export failed");
      }
      const blob = await res.blob();
      const base = (activeDraft.resume.basics.fullName || "Minimalist")
        .trim()
        .replace(/[^a-zA-Z0-9\s_-]/g, "")
        .replace(/\s+/g, "_");
      downloadBlob(blob, `${base}_Resume.pdf`);
      showToast("PDF downloaded");
    } catch (err) {
      showToast(
        err instanceof Error
          ? `PDF error: ${err.message}. Try Print View as fallback.`
          : "PDF export failed"
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportDocx = async () => {
    setExportingDocx(true);
    try {
      let shapedPhoto = photoDataUrl;
      if (photoDataUrl && activeDraft.design.photo.enabled) {
        const borderColor = activeDraft.design.photo.border
          ? activeDraft.design.palette.accent
          : null;
        shapedPhoto = await renderShapedPhotoForWord(
          photoDataUrl,
          activeDraft.design.photo.shape,
          borderColor
        );
      }

      const res = await fetch("/api/export/docx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume: activeDraft.resume,
          design: activeDraft.design,
          photoDataUrl: shapedPhoto,
        }),
      });
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errData.error || "Word export failed");
      }
      const blob = await res.blob();
      const base = (activeDraft.resume.basics.fullName || "Minimalist")
        .trim()
        .replace(/[^a-zA-Z0-9\s_-]/g, "")
        .replace(/\s+/g, "_");
      downloadBlob(blob, `${base}_Resume.docx`);
      showToast("Word (.docx) downloaded");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Word export failed");
    } finally {
      setExportingDocx(false);
    }
  };

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] dark:bg-zinc-950 text-zinc-500 dark:text-zinc-400 text-xs">
        Loading minimalist studio...
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-[#F5F5F6] dark:bg-zinc-950 overflow-hidden transition-colors">
      {/* Hidden JSON Backup Import Input */}
      <input
        ref={backupInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          handleImportBackupJson(e.target.files?.[0]);
          e.target.value = "";
        }}
      />

      {/* Top Studio Bar */}
      <header className="h-14 shrink-0 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-4 flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href="/"
            className="w-7 h-7 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold flex items-center justify-center shrink-0"
            title="Back to home"
          >
            K
          </Link>

          {/* Draft Selector */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowDraftMenu((v) => !v)}
              className="flex items-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/80 hover:bg-zinc-100 dark:hover:bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 max-w-[200px]"
            >
              <span className="truncate">{activeDraft.title}</span>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            </button>

            {showDraftMenu && (
              <div className="absolute left-0 mt-1.5 w-64 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg py-1.5 z-40">
                <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  Local Drafts
                </div>
                <div className="max-h-48 overflow-y-auto">
                  {drafts.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => {
                        setActiveId(d.id);
                        setShowDraftMenu(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-1.5 text-left text-xs hover:bg-zinc-50 dark:hover:bg-zinc-800 ${
                        d.id === activeId
                          ? "font-semibold text-zinc-900 dark:text-white"
                          : "text-zinc-600 dark:text-zinc-400"
                      }`}
                    >
                      <span className="truncate">{d.title}</span>
                      {d.id === activeId && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  ))}
                </div>
                <div className="border-t border-zinc-100 dark:border-zinc-800 mt-1 pt-1 px-1.5 flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={createNewDraft}
                    className="flex items-center gap-2 rounded px-2 py-1.5 text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  >
                    <Plus className="w-3.5 h-3.5" /> New Draft
                  </button>
                  <button
                    type="button"
                    onClick={duplicateDraft}
                    className="flex items-center gap-2 rounded px-2 py-1.5 text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  >
                    <Copy className="w-3.5 h-3.5" /> Duplicate Current
                  </button>
                  <button
                    type="button"
                    onClick={handleExportBackupJson}
                    className="flex items-center gap-2 rounded px-2 py-1.5 text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  >
                    <HardDriveDownload className="w-3.5 h-3.5" /> Export Backup (.json)
                  </button>
                  <button
                    type="button"
                    onClick={() => backupInputRef.current?.click()}
                    className="flex items-center gap-2 rounded px-2 py-1.5 text-xs text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                  >
                    <HardDriveUpload className="w-3.5 h-3.5" /> Import Backup (.json)
                  </button>
                  {drafts.length > 1 && (
                    <button
                      type="button"
                      onClick={deleteCurrentDraft}
                      className="flex items-center gap-2 rounded px-2 py-1.5 text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete Current
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Undo / Redo */}
          <div className="hidden sm:flex items-center rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-0.5">
            <button
              type="button"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              className="p-1 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white disabled:opacity-30"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              className="p-1 text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white disabled:opacity-30"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center Actions + Engine Toggle */}
        <div className="hidden lg:flex items-center gap-2">
          <div
            className="inline-flex items-center rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-100/80 dark:bg-zinc-800 p-0.5 text-[11px] font-medium"
            title="Switch between instant offline Local Mode (no API) and Gemini AI Mode"
          >
            <button
              type="button"
              onClick={() => handleChangeEngineMode("local")}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 transition-colors ${
                engineMode === "local"
                  ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-xs"
                  : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              <Cpu className="w-3 h-3" /> Local
            </button>
            <button
              type="button"
              onClick={() => handleChangeEngineMode("ai")}
              className={`inline-flex items-center gap-1 rounded px-2 py-1 transition-colors ${
                engineMode === "ai"
                  ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-xs"
                  : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
              }`}
            >
              <Sparkles className="w-3 h-3" /> AI
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowTemplateGallery(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 px-3 py-1.5 text-xs font-medium text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Choose Resumes
          </button>
          <button
            type="button"
            onClick={() => setShowResumeModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            Upload Resume
          </button>
          <button
            type="button"
            onClick={() => setShowReferenceModal(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-500 hover:text-zinc-900 dark:hover:text-white transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Match Reference
          </button>
        </div>

        {/* Right Theme + Export Buttons */}
        <div className="flex items-center gap-2">
          <ThemeToggle />

          <Link
            href="/print"
            target="_blank"
            className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:border-zinc-400 dark:hover:border-zinc-500 transition-colors"
            title="Open clean print preview"
          >
            <Printer className="w-3.5 h-3.5" />
          </Link>

          <button
            type="button"
            disabled={exportingDocx}
            onClick={handleExportDocx}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-400 dark:hover:border-zinc-500 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 transition-colors"
          >
            {exportingDocx ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5" />
            )}
            Word (.docx)
          </button>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 dark:bg-zinc-100 px-3.5 py-1.5 text-xs font-medium text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-50 transition-colors"
          >
            {exportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Download PDF
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Left Editor Panel */}
        <aside className="w-full md:w-[390px] lg:w-[420px] shrink-0 bg-[#FAFAFA] dark:bg-zinc-950 border-r border-zinc-200 dark:border-zinc-800 flex flex-col min-h-0">
          <div className="px-3 pt-3 pb-2 bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
            <div className="grid grid-cols-3 gap-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 p-1">
              {(
                [
                  ["content", "Content", FileText],
                  ["design", "Design", Palette],
                  ["photo", "Photo", Camera],
                ] as const
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-all ${
                    activeTab === id
                      ? "bg-white dark:bg-zinc-950 text-zinc-900 dark:text-white shadow-xs"
                      : "text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>

            <div className="flex lg:hidden gap-1.5 mt-2">
              <button
                type="button"
                onClick={() => setShowTemplateGallery(true)}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-md bg-zinc-900 dark:bg-zinc-100 py-1.5 text-[11px] font-medium text-white dark:text-zinc-900"
              >
                <LayoutGrid className="w-3 h-3" /> Choose Resumes
              </button>
              <button
                type="button"
                onClick={() => setShowResumeModal(true)}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-zinc-200 dark:border-zinc-700 py-1.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
              >
                <Upload className="w-3 h-3" /> Upload
              </button>
              <button
                type="button"
                onClick={() => setShowReferenceModal(true)}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-md border border-zinc-200 dark:border-zinc-700 py-1.5 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
              >
                <Sparkles className="w-3 h-3" /> Reference
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5">
            {activeTab === "content" && (
              <ContentEditor
                resume={activeDraft.resume}
                engineMode={engineMode}
                onChange={handleResumeChange}
                focusedSection={focusedSection}
                onNotify={showToast}
              />
            )}
            {activeTab === "design" && (
              <DesignEditor
                design={activeDraft.design}
                engineMode={engineMode}
                onChange={handleDesignChange}
                onOpenReferenceModal={() => setShowReferenceModal(true)}
                referenceImageDataUrl={referenceImageDataUrl}
                referenceFileName={referenceFileName}
                showReferenceCompare={showReferenceCompare}
                onToggleReferenceCompare={() => setShowReferenceCompare((v) => !v)}
                onNotify={showToast}
              />
            )}
            {activeTab === "photo" && (
              <PhotoEditor
                design={activeDraft.design}
                photoDataUrl={photoDataUrl}
                onChangeDesign={handleDesignChange}
                onChangePhoto={handlePhotoChange}
              />
            )}
          </div>
        </aside>

        {/* Right Live Preview Canvas */}
        <section className="hidden md:flex flex-1 flex-col min-w-0 min-h-0 bg-[#F2F2F4] dark:bg-[#0D0D10]">
          {/* Canvas Toolbar */}
          <div className="h-10 shrink-0 px-4 bg-[#F5F5F6] dark:bg-zinc-900/90 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-medium text-zinc-700 dark:text-zinc-200 truncate">
                {activeDraft.design.name}
              </span>
              <span>·</span>
              <span>{activeDraft.design.pageSize}</span>
              <span>·</span>
              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  pageCount <= 1
                    ? "bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/70"
                    : "bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70"
                }`}
              >
                {pageCount === 1 ? "1 page" : `${pageCount} pages`}
              </span>
              {pageCount > 1 && (
                <button
                  type="button"
                  onClick={handleAutoFitOnePage}
                  className="inline-flex items-center gap-1 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-2 py-0.5 text-[11px] font-medium text-zinc-800 dark:text-zinc-200 hover:border-zinc-900 dark:hover:border-zinc-400 transition-colors"
                  title="Tighten density and font size to fit neatly on 1 page"
                >
                  <Minimize2 className="w-3 h-3" />
                  Auto-Fit 1 Page
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {referenceImageDataUrl && (
                <button
                  type="button"
                  onClick={() => setShowReferenceCompare((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium transition-colors ${
                    showReferenceCompare
                      ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900"
                      : "bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:border-zinc-400"
                  }`}
                >
                  <Columns2 className="w-3 h-3" />
                  Compare
                </button>
              )}

              <div className="flex items-center gap-1 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-md px-1.5 py-0.5">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.08).toFixed(2))))}
                  className="p-0.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  title="Zoom out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-[11px] font-medium text-zinc-700 dark:text-zinc-200">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.15, Number((z + 0.08).toFixed(2))))}
                  className="p-0.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                  title="Zoom in"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Scrollable Preview Surface */}
          <div className="flex-1 overflow-auto p-6 lg:p-8">
            <div className="flex items-start justify-center gap-6 min-w-max">
              {showReferenceCompare && referenceImageDataUrl && (
                <div
                  className="space-y-2 shrink-0"
                  style={{ width: `${Math.round(pageWidth * zoom * 0.72)}px` }}
                >
                  <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Reference Design
                  </div>
                  <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-2 shadow-sm">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={referenceImageDataUrl}
                      alt="Uploaded reference resume"
                      className="w-full h-auto rounded object-contain"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {showReferenceCompare && referenceImageDataUrl && (
                  <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                    Your Redesigned Resume (click any section to edit)
                  </div>
                )}
                <PaginatedResumePreview
                  resume={activeDraft.resume}
                  design={activeDraft.design}
                  photoDataUrl={photoDataUrl}
                  zoom={zoom}
                  onSelectSection={handleSelectSectionOnPreview}
                  onMetricsChange={handleMetricsChange}
                />
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Modals */}
      <TemplateGalleryModal
        open={showTemplateGallery}
        onClose={() => setShowTemplateGallery(false)}
        currentDesignId={activeDraft.design.id}
        resume={activeDraft.resume}
        photoDataUrl={photoDataUrl}
        onSelectTemplate={(selected) => {
          handleDesignChange(selected);
          showToast(`Applied "${selected.name}" design to your resume (Ctrl+Z to undo)`);
        }}
      />
      <ResumeUploadModal
        open={showResumeModal}
        engineMode={engineMode}
        onChangeEngineMode={handleChangeEngineMode}
        onClose={() => setShowResumeModal(false)}
        onSuccess={handleParsedResume}
      />
      <ReferenceUploadModal
        open={showReferenceModal}
        engineMode={engineMode}
        onChangeEngineMode={handleChangeEngineMode}
        onClose={() => setShowReferenceModal(false)}
        onSuccess={handleExtractedDesign}
      />

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-4 py-2.5 text-xs font-medium text-white dark:text-zinc-900 shadow-xl border border-zinc-800 dark:border-zinc-200">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function StudioPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] text-zinc-500 text-xs">
          Loading studio...
        </div>
      }
    >
      <StudioInner />
    </Suspense>
  );
}
