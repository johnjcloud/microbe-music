import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Microbe Music — Just Intonation Scale Lab & Generative Studio",
  description:
    "Acoustic Microscopy Lab for Just Intonation scale design, ClojureScript generative music, and DAW tuning exports (.scl, .kbm, .ascl, .tun).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="antialiased bg-[#0C0D0B] text-[#F2ECE0] selection:bg-[#E5A93C]/25 selection:text-[#F2ECE0] font-sans">
        {children}
      </body>
    </html>
  );
}
