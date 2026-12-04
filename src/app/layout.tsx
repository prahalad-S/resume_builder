import type { Metadata } from "next";
import "./globals.css";
import { GOOGLE_FONTS_HREF } from "@/lib/schemas/design";

export const metadata: Metadata = {
  title: "Kanso — Minimalist AI Resume Builder & Redesigner",
  description:
    "Upload your resume to transform it into a clean, minimalist design. Match any reference image or PDF style, add your photo, and export crisp PDF & editable Word files.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('kanso_theme_v1');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={GOOGLE_FONTS_HREF} />
      </head>
      <body className="min-h-screen antialiased bg-[#FAFAFA] text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100 transition-colors">
        {children}
      </body>
    </html>
  );
}
