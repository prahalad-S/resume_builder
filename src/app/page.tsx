import Link from "next/link";
import {
  Upload,
  Sparkles,
  FileDown,
  Camera,
  ArrowRight,
  LayoutTemplate,
  CheckCircle2,
} from "lucide-react";
import { ResumeRenderer } from "@/components/resume/ResumeRenderer";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { SAMPLE_RESUME } from "@/lib/schemas/resume";
import { DESIGN_PRESETS } from "@/lib/presets";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Minimal Header */}
      <header className="border-b border-zinc-200/80 dark:border-zinc-800 bg-white/80 dark:bg-zinc-950/85 backdrop-blur-sm sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-md bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold flex items-center justify-center">
              K
            </span>
            <span className="text-sm font-semibold tracking-tight">Kanso Resume</span>
          </Link>

          <div className="flex items-center gap-3">
            <Link
              href="/studio?action=upload-resume"
              className="text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition-colors hidden sm:inline-block"
            >
              Upload Resume
            </Link>
            <ThemeToggle />
            <Link
              href="/studio"
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 px-3.5 py-2 text-xs font-medium text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors"
            >
              Open Studio <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="max-w-6xl mx-auto px-6 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Left Copy & Quick Actions */}
          <div className="lg:col-span-6 space-y-8">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
                <Sparkles className="w-3 h-3 text-zinc-900 dark:text-zinc-100" />
                Minimalist Resume Redesigner · Local-First
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight leading-[1.12] text-zinc-950 dark:text-white">
                Turn any resume into a clean, minimalist design.
              </h1>
              <p className="text-sm sm:text-base text-zinc-600 dark:text-zinc-400 leading-relaxed max-w-xl">
                Upload your existing resume to redesign it effortlessly, match the layout and look
                of any reference image or PDF you admire, add a cropped profile photo, and export
                in crisp <strong className="text-zinc-900 dark:text-zinc-100">PDF</strong> and
                editable <strong className="text-zinc-900 dark:text-zinc-100">Word (.docx)</strong>.
              </p>
            </div>

            {/* 3 Primary Entry Cards */}
            <div className="space-y-3">
              <Link
                href="/studio?action=upload-resume"
                className="group flex items-center justify-between rounded-xl border border-zinc-900 dark:border-zinc-100 bg-zinc-900 dark:bg-zinc-100 p-4 text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-all"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-white/10 dark:bg-zinc-900/10 flex items-center justify-center shrink-0">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">Upload Existing Resume</div>
                    <div className="text-xs text-zinc-300 dark:text-zinc-600 mt-0.5">
                      PDF, Word (.docx), or text — instantly structured &amp; redesigned
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-300 dark:text-zinc-600 group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                href="/studio?action=upload-reference"
                className="group flex items-center justify-between rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Match a Reference UI Design
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Upload a screenshot, image, or PDF — extracts layout, colors &amp; style
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                href="/studio"
                className="group flex items-center justify-between rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 hover:border-zinc-400 dark:hover:border-zinc-600 transition-all"
              >
                <div className="flex items-center gap-3.5">
                  <div className="w-10 h-10 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center shrink-0">
                    <LayoutTemplate className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      Start in Minimalist Studio
                    </div>
                    <div className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                      Browse 10 commercial-free templates, live artboards &amp; photo cropper
                    </div>
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-white group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>

            {/* Capabilities Strip */}
            <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-zinc-600 dark:text-zinc-400">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-zinc-800 dark:text-zinc-200 shrink-0" />
                <span>Photo upload, crop &amp; shape controls</span>
              </div>
              <div className="flex items-center gap-2">
                <FileDown className="w-4 h-4 text-zinc-800 dark:text-zinc-200 shrink-0" />
                <span>ATS-friendly PDF &amp; Word (.docx)</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-zinc-800 dark:text-zinc-200 shrink-0" />
                <span>Works offline · zero API needed</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-zinc-800 dark:text-zinc-200 shrink-0" />
                <span>Ctrl+V screenshot reference paste</span>
              </div>
            </div>
          </div>

          {/* Right Live Scaled Minimalist Preview */}
          <div className="lg:col-span-6 flex justify-center">
            <div className="relative rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-100/70 dark:bg-zinc-900/90 p-4 sm:p-5 shadow-xs">
              <div
                className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white shadow-md"
                style={{ width: "445px", height: "629px", maxWidth: "calc(100vw - 64px)" }}
              >
                <div
                  style={{
                    transform: "scale(0.56)",
                    transformOrigin: "top left",
                    width: "794px",
                  }}
                >
                  <ResumeRenderer resume={SAMPLE_RESUME} design={DESIGN_PRESETS[0]} />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between px-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                <span>Live preview · Swiss Clean preset</span>
                <span>A4 · Selectable PDF &amp; Word</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
