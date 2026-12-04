import type { Metadata } from "next";
import "./globals.css";
import { GOOGLE_FONTS_HREF } from "@/lib/schemas/design";

export const metadata: Metadata = {
  title: "Kanso — Minimalist AI Resume Builder & Redesigner",
  description:
    "Upload your resume to transform it into a clean, minimalist design. Match any reference image or PDF style, add your photo, and export crisp PDF & editable Word files.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={GOOGLE_FONTS_HREF} />
      </head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
