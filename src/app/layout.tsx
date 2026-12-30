import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Microbe Music — Just Intonation Scale & Generative Studio",
  description:
    "Just-temperament microtonal scale engine and ClojureScript generative music studio with real-time Web Audio synthesis and WAV export.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-[#080a0f] text-slate-100 selection:bg-cyan-500/30 font-sans">
        {children}
      </body>
    </html>
  );
}
