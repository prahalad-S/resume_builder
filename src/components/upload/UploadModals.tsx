"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Upload,
  FileText,
  Sparkles,
  Image as ImageIcon,
  Clipboard,
  Loader2,
  AlertCircle,
  KeyRound,
  Cpu,
} from "lucide-react";
import type { ResumeData } from "@/lib/schemas/resume";
import type { DesignSpec } from "@/lib/schemas/design";
import {
  extractDesignFromImageLocally,
  previewReferenceColors,
  type ExtractedColorPreview,
} from "@/lib/local/localDesignExtractor";

export type EngineMode = "local" | "ai";
export type ReferenceApplyScope = "layout-and-colors" | "layout-only";

const SESSION_KEY_STORAGE = "kanso_session_gemini_key";

function getStoredSessionKey(): string {
  if (typeof window === "undefined") return "";
  return window.sessionStorage.getItem(SESSION_KEY_STORAGE) || "";
}

function setStoredSessionKey(val: string) {
  if (typeof window === "undefined") return;
  if (val.trim()) {
    window.sessionStorage.setItem(SESSION_KEY_STORAGE, val.trim());
  } else {
    window.sessionStorage.removeItem(SESSION_KEY_STORAGE);
  }
}

interface ResumeUploadModalProps {
  open: boolean;
  engineMode: EngineMode;
  onChangeEngineMode: (mode: EngineMode) => void;
  onClose: () => void;
  onSuccess: (resume: ResumeData, createNewDraft: boolean, notice?: string) => void;
}

export function ResumeUploadModal({
  open,
  engineMode,
  onChangeEngineMode,
  onClose,
  onSuccess,
}: ResumeUploadModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"file" | "text">("file");
  const [importTarget, setImportTarget] = useState<"new" | "replace">("new");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rawText, setRawText] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    if (open) {
      setApiKey(getStoredSessionKey());
      setError(null);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async () => {
    setError(null);
    if (mode === "file" && !selectedFile) {
      setError("Please select a resume file first.");
      return;
    }
    if (mode === "text" && !rawText.trim()) {
      setError("Please paste your resume text first.");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("mode", engineMode);
      if (mode === "file" && selectedFile) {
        formData.append("file", selectedFile);
      } else {
        formData.append("rawText", rawText);
      }

      const headers: Record<string, string> = {};
      if (engineMode === "ai" && apiKey.trim()) {
        headers["x-gemini-api-key"] = apiKey.trim();
        setStoredSessionKey(apiKey.trim());
      }

      const res = await fetch("/api/parse-resume", {
        method: "POST",
        headers,
        body: formData,
      });

      const data = (await res.json()) as {
        resume?: ResumeData;
        notice?: string;
        error?: string;
      };
      if (!res.ok || !data.resume) {
        if (data.error?.includes("GEMINI_API_KEY")) {
          setShowKeyInput(true);
        }
        throw new Error(data.error || "Failed to parse resume.");
      }

      onSuccess(data.resume, importTarget === "new", data.notice);
      setSelectedFile(null);
      setRawText("");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Upload Resume to Redesign</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              {engineMode === "local"
                ? "Instant offline parser (zero API calls, never rate-limited)."
                : "Gemini AI parser with automatic local fallback if busy."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-900 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Engine Mode Selector */}
          <div className="flex items-center justify-between rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950 px-3 py-2 text-xs">
            <span className="text-zinc-600 font-medium">Parsing engine</span>
            <div className="inline-flex rounded-md bg-zinc-200/70 dark:bg-zinc-800 p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => onChangeEngineMode("local")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition-colors ${
                  engineMode === "local"
                    ? "bg-white text-zinc-900 shadow-xs"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                <Cpu className="w-3 h-3" /> Local (No API)
              </button>
              <button
                type="button"
                onClick={() => onChangeEngineMode("ai")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition-colors ${
                  engineMode === "ai"
                    ? "bg-white text-zinc-900 shadow-xs"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                <Sparkles className="w-3 h-3" /> Gemini AI
              </button>
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="flex rounded-lg bg-zinc-100 dark:bg-zinc-800 p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode("file")}
              className={`flex-1 rounded-md py-1.5 transition-colors ${
                mode === "file"
                  ? "bg-white text-zinc-900 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              Upload File (PDF / Word / TXT)
            </button>
            <button
              type="button"
              onClick={() => setMode("text")}
              className={`flex-1 rounded-md py-1.5 transition-colors ${
                mode === "text"
                  ? "bg-white text-zinc-900 shadow-xs"
                  : "text-zinc-500 hover:text-zinc-800"
              }`}
            >
              Paste Text
            </button>
          </div>

          {mode === "file" ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) setSelectedFile(dropped);
              }}
              onClick={() => fileRef.current?.click()}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-7 text-center transition-colors ${
                dragOver
                  ? "border-zinc-900 bg-zinc-50"
                  : "border-zinc-200 hover:border-zinc-400 bg-zinc-50/40"
              }`}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt,.md,image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setSelectedFile(f);
                  e.target.value = "";
                }}
              />
              {selectedFile ? (
                <div className="space-y-1.5">
                  <FileText className="w-8 h-8 text-zinc-900 mx-auto" />
                  <div className="text-sm font-medium text-zinc-900">{selectedFile.name}</div>
                  <div className="text-xs text-zinc-500">
                    {(selectedFile.size / 1024).toFixed(1)} KB · Click to change file
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <Upload className="w-7 h-7 text-zinc-400 mx-auto" />
                  <div className="text-sm font-medium text-zinc-800">
                    Drop your resume here or click to browse
                  </div>
                  <div className="text-xs text-zinc-500">
                    {engineMode === "local"
                      ? "Works offline with PDF, Word (.docx), and TXT files (max 15 MB)"
                      : "Supports PDF, Word (.docx), TXT, or resume image (max 15 MB)"}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <textarea
              rows={8}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Paste your existing resume content here..."
              className="w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 p-3 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:border-zinc-900 dark:focus:border-zinc-400 focus:outline-none"
            />
          )}

          {/* Import Target Toggle */}
          <div className="flex items-center justify-between rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950 px-3 py-2 text-xs">
            <span className="text-zinc-600 font-medium">Import destination</span>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 cursor-pointer text-zinc-800">
                <input
                  type="radio"
                  name="import-target"
                  checked={importTarget === "new"}
                  onChange={() => setImportTarget("new")}
                  className="accent-zinc-900"
                />
                New draft
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer text-zinc-800">
                <input
                  type="radio"
                  name="import-target"
                  checked={importTarget === "replace"}
                  onChange={() => setImportTarget("replace")}
                  className="accent-zinc-900"
                />
                Replace current
              </label>
            </div>
          </div>

          {/* Optional API Key Override (only relevant in Gemini AI mode) */}
          {engineMode === "ai" && (
            <div>
              <button
                type="button"
                onClick={() => setShowKeyInput((v) => !v)}
                className="flex items-center gap-1.5 text-[11px] text-zinc-500 hover:text-zinc-800"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {showKeyInput ? "Hide Gemini API Key override" : "Need to enter a Gemini API Key?"}
              </button>
              {showKeyInput && (
                <div className="mt-2">
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Optional: paste GEMINI_API_KEY (or configure .env.local)"
                    className="w-full rounded-md border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-zinc-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={handleSubmit}
              className="flex items-center gap-2 rounded-md bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-xs font-medium text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Parsing Resume...
                </>
              ) : (
                <>
                  {engineMode === "local" ? (
                    <Cpu className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {engineMode === "local" ? "Parse Locally (Instant)" : "Parse with Gemini AI"}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ReferenceUploadModalProps {
  open: boolean;
  engineMode: EngineMode;
  onChangeEngineMode: (mode: EngineMode) => void;
  onClose: () => void;
  onSuccess: (
    design: DesignSpec,
    previewDataUrl: string | null,
    fileName: string,
    applyScope: ReferenceApplyScope,
    notice?: string
  ) => void;
}

export function ReferenceUploadModal({
  open,
  engineMode,
  onChangeEngineMode,
  onClose,
  onSuccess,
}: ReferenceUploadModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [applyScope, setApplyScope] = useState<ReferenceApplyScope>("layout-and-colors");
  const [colorPreview, setColorPreview] = useState<ExtractedColorPreview | null>(null);
  const [selectedAccent, setSelectedAccent] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const attachFile = (file: File) => {
    setSelectedFile(file);
    setError(null);
    setColorPreview(null);
    setSelectedAccent(null);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          const url = reader.result;
          setPreviewUrl(url);
          previewReferenceColors(url)
            .then((colors) => {
              setColorPreview(colors);
              setSelectedAccent(colors.accent);
            })
            .catch(() => {});
        }
      };
      reader.readAsDataURL(file);
    } else {
      setPreviewUrl(null);
    }
  };

  useEffect(() => {
    if (!open) return;
    setApiKey(getStoredSessionKey());
    setError(null);

    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            const pastedFile = new File([blob], "pasted-screenshot.png", {
              type: blob.type || "image/png",
            });
            attachFile(pastedFile);
            break;
          }
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [open]);

  if (!open) return null;

  const handleAnalyze = async () => {
    if (!selectedFile) {
      setError("Please upload or paste a reference image or PDF first.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      // 1. Local (Zero-API) in-browser pixel & layout analyzer
      if (engineMode === "local") {
        if (!previewUrl) {
          throw new Error(
            "Local (Zero API) mode analyzes PNG/JPG/WebP images & screenshots directly in your browser. Take a screenshot of your PDF and press Ctrl+V here, or switch to Gemini AI mode for raw PDFs."
          );
        }
        const design = await extractDesignFromImageLocally(previewUrl, selectedAccent);
        onSuccess(
          design,
          previewUrl,
          selectedFile.name,
          applyScope,
          applyScope === "layout-and-colors"
            ? "Applied reference layout + colors locally"
            : "Applied reference layout only (kept your current colors)"
        );
        setSelectedFile(null);
        setPreviewUrl(null);
        setColorPreview(null);
        onClose();
        return;
      }

      // 2. Gemini AI mode with seamless automatic local fallback on 503/429 if image preview exists
      const formData = new FormData();
      formData.append("file", selectedFile);

      const headers: Record<string, string> = {};
      if (apiKey.trim()) {
        headers["x-gemini-api-key"] = apiKey.trim();
        setStoredSessionKey(apiKey.trim());
      }

      const res = await fetch("/api/extract-design", {
        method: "POST",
        headers,
        body: formData,
      });

      const data = (await res.json()) as { design?: DesignSpec; error?: string };
      if (!res.ok || !data.design) {
        if (previewUrl && (res.status === 503 || res.status === 429 || res.status === 400)) {
          const localDesign = await extractDesignFromImageLocally(previewUrl, selectedAccent);
          onSuccess(
            localDesign,
            previewUrl,
            selectedFile.name,
            applyScope,
            applyScope === "layout-and-colors"
              ? "Gemini was busy — applied reference layout + colors locally"
              : "Gemini was busy — applied reference layout only locally"
          );
          setSelectedFile(null);
          setPreviewUrl(null);
          setColorPreview(null);
          onClose();
          return;
        }
        if (data.error?.includes("GEMINI_API_KEY")) {
          setShowKeyInput(true);
        }
        throw new Error(data.error || "Failed to analyze reference design.");
      }

      onSuccess(
        data.design,
        previewUrl,
        selectedFile.name,
        applyScope,
        applyScope === "layout-and-colors"
          ? `Applied reference layout + colors: ${data.design.name}`
          : `Applied reference layout only: ${data.design.name}`
      );
      setSelectedFile(null);
      setPreviewUrl(null);
      setColorPreview(null);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to extract design.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Match Reference UI Design</h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Upload a screenshot or image — or press{" "}
              <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1 py-0.5 text-[10px] font-mono">
                Ctrl+V
              </kbd>{" "}
              to paste a screenshot.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-900 p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Engine Mode Selector */}
          <div className="flex items-center justify-between rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950 px-3 py-2 text-xs">
            <span className="text-zinc-600 font-medium">Analysis engine</span>
            <div className="inline-flex rounded-md bg-zinc-200/70 dark:bg-zinc-800 p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => onChangeEngineMode("local")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition-colors ${
                  engineMode === "local"
                    ? "bg-white text-zinc-900 shadow-xs"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                <Cpu className="w-3 h-3" /> Local (No API)
              </button>
              <button
                type="button"
                onClick={() => onChangeEngineMode("ai")}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 transition-colors ${
                  engineMode === "ai"
                    ? "bg-white text-zinc-900 shadow-xs"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                <Sparkles className="w-3 h-3" /> Gemini AI
              </button>
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const dropped = e.dataTransfer.files?.[0];
              if (dropped) attachFile(dropped);
            }}
            onClick={() => fileRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              dragOver
                ? "border-zinc-900 bg-zinc-50"
                : "border-zinc-200 hover:border-zinc-400 bg-zinc-50/40"
            }`}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,application/pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) attachFile(f);
                e.target.value = "";
              }}
            />
            {selectedFile ? (
              <div className="space-y-2.5">
                {previewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={previewUrl}
                    alt="Reference design preview"
                    className="max-h-52 mx-auto rounded-md border border-zinc-200 shadow-xs object-contain"
                  />
                ) : (
                  <FileText className="w-9 h-9 text-zinc-800 mx-auto" />
                )}
                <div className="text-xs font-medium text-zinc-900">{selectedFile.name}</div>
                <div className="text-[11px] text-zinc-500">Click to pick a different reference</div>
              </div>
            ) : (
              <div className="space-y-2 py-3">
                <div className="flex items-center justify-center gap-2 text-zinc-400">
                  <ImageIcon className="w-6 h-6" />
                  <Clipboard className="w-5 h-5" />
                </div>
                <div className="text-sm font-medium text-zinc-800">
                  Drop a resume screenshot or image — or press Ctrl+V
                </div>
                <div className="text-xs text-zinc-500">
                  {engineMode === "local"
                    ? "Detects sidebar, top banner, dark/light theme, accent hex & spacing locally in-browser"
                    : "Gemini Vision extracts layout, palette, typography, icons & timelines (auto-falls back locally if busy)"}
                </div>
              </div>
            )}
          </div>

          {/* Apply Scope Selector: Layout + Colors vs Layout Only */}
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-950 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-zinc-700">What to apply from reference</span>
              <div className="inline-flex rounded-md bg-zinc-200/70 dark:bg-zinc-800 p-0.5 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setApplyScope("layout-and-colors")}
                  className={`rounded px-2.5 py-1 transition-colors ${
                    applyScope === "layout-and-colors"
                      ? "bg-white text-zinc-900 shadow-xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  Layout + Colors
                </button>
                <button
                  type="button"
                  onClick={() => setApplyScope("layout-only")}
                  className={`rounded px-2.5 py-1 transition-colors ${
                    applyScope === "layout-only"
                      ? "bg-white text-zinc-900 shadow-xs"
                      : "text-zinc-600 hover:text-zinc-900"
                  }`}
                >
                  Layout Style Only
                </button>
              </div>
            </div>

            {colorPreview && applyScope === "layout-and-colors" && (
              <div className="pt-1 border-t border-zinc-200/70 flex items-center justify-between gap-2">
                <span className="text-[11px] text-zinc-500">
                  Detected colors (click accent):
                </span>
                <div className="flex items-center gap-1.5">
                  {colorPreview.swatches.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setSelectedAccent(hex)}
                      title={`Use ${hex} as accent`}
                      className={`w-5 h-5 rounded-full border transition-transform ${
                        selectedAccent === hex
                          ? "scale-110 ring-2 ring-zinc-900 ring-offset-1 border-white"
                          : "border-zinc-300 hover:scale-105"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>

          {engineMode === "ai" && (
            <div>
              <button
                type="button"
                onClick={() => setShowKeyInput((v) => !v)}
                className="flex items-center gap-1.5 text-[11px] text-zinc-500 hover:text-zinc-800"
              >
                <KeyRound className="w-3.5 h-3.5" />
                {showKeyInput ? "Hide Gemini API Key override" : "Need to enter a Gemini API Key?"}
              </button>
              {showKeyInput && (
                <div className="mt-2">
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Optional: paste GEMINI_API_KEY (or configure .env.local)"
                    className="w-full rounded-md border border-zinc-200 px-2.5 py-1.5 text-xs text-zinc-900 focus:border-zinc-900 focus:outline-none"
                  />
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-zinc-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={loading || !selectedFile}
              onClick={handleAnalyze}
              className="flex items-center gap-2 rounded-md bg-zinc-900 dark:bg-zinc-100 px-4 py-2 text-xs font-medium text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Analyzing Design...
                </>
              ) : (
                <>
                  {engineMode === "local" ? (
                    <Cpu className="w-3.5 h-3.5" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  {engineMode === "local" ? "Match Locally (Instant)" : "Match with Gemini AI"}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
