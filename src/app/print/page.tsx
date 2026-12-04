"use client";

import React, { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { ResumeRenderer } from "@/components/resume/ResumeRenderer";
import {
  loadDrafts,
  loadActiveDraftId,
  loadDraftAssets,
  type ResumeDraft,
} from "@/lib/storage/localStore";

export default function PrintPage() {
  const [draft, setDraft] = useState<ResumeDraft | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);

  useEffect(() => {
    const drafts = loadDrafts();
    const activeId = loadActiveDraftId();
    const selected = drafts.find((d) => d.id === activeId) ?? drafts[0];
    setDraft(selected);
    if (selected) {
      loadDraftAssets(selected.id).then((assets) => {
        setPhotoDataUrl(assets.photoDataUrl);
      });
    }
  }, []);

  if (!draft) {
    return (
      <div className="min-h-screen flex items-center justify-center text-xs text-zinc-500">
        Preparing print view...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-100 py-8 print:bg-white print:py-0">
      <div className="no-print max-w-[794px] mx-auto mb-4 flex items-center justify-between px-2">
        <span className="text-xs text-zinc-500">
          Print Preview · {draft.design.pageSize} · Selectable Text
        </span>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
        >
          <Printer className="w-3.5 h-3.5" /> Print / Save as PDF
        </button>
      </div>
      <div className="mx-auto w-fit shadow-lg print:shadow-none">
        <ResumeRenderer
          resume={draft.resume}
          design={draft.design}
          photoDataUrl={photoDataUrl}
          forPrint
        />
      </div>
    </div>
  );
}
