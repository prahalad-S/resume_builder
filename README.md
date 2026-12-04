# Kanso — Minimalist AI Resume Builder & Redesigner

A clean, minimalist Next.js resume builder that lets you:

- **Upload an existing resume** (`.pdf`, `.docx`, `.txt`, or pasted text) and transform it into an editable, minimalist layout via Google Gemini.
- **Match any reference resume UI design** by uploading a screenshot, image (`.png`, `.jpg`, `.webp`), or `.pdf` — or pressing `Ctrl+V` to paste a screenshot directly — and compare side-by-side.
- **Upload & crop a profile photo** with Circle, Rounded, or Square masks, placement controls, and a 1-click visibility toggle.
- **Export high-fidelity PDF** (selectable, ATS-friendly vector text via Playwright Chromium/Edge/Chrome) and **editable Microsoft Word (`.docx`)** files with embedded photos and two-column sidebar support.
- **Local-first privacy**: No login required. Drafts persist in `localStorage` and photos/reference thumbnails persist in `IndexedDB`.

## Quick Start

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure your Gemini API key (needed for AI resume parsing and reference-design extraction):
   ```bash
   copy .env.local.example .env.local
   ```
   Then set `GEMINI_API_KEY` inside `.env.local` (you can also paste a session key directly inside the upload modal).

3. Run the development server:
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## Scripts

- `npm run dev` — Start local Next.js dev server
- `npm run build` — Production build
- `npm run typecheck` — Run TypeScript typechecking
- `npm test` — Run unit & export tests (Vitest)
