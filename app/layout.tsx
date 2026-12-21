import type { Metadata } from "next";
import { Navbar } from "@/components/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "Inundation — Turn a flood of school papers into a clear plan.",
  description:
    "A supportive, all-in-one study companion for school students: scan papers, generate custom practice tests, grade handwritten answers, and build a balanced daily schedule.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 font-sans text-slate-900 antialiased">
        <Navbar />
        {children}
      </body>
    </html>
  );
}
