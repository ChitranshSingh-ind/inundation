import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import {
  Instrument_Serif,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import { NavigationProgressBar } from "@/components/NavigationProgressBar";
import "./globals.css";

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
  process.env.AUTH_URL?.trim() ||
  "https://inundation.deployxa.online";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "Inundation",
  title: {
    default: "Inundation — Turn a flood of school papers into a clear plan.",
    template: "%s — Inundation",
  },
  description:
    "A calm, tactile study companion for school students: scan papers, generate custom practice tests, grade handwritten answers, and build a balanced daily schedule.",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    siteName: "Inundation",
    title: "Inundation — Turn a flood of school papers into a clear plan.",
    description:
      "Scan worksheets and past tests, generate custom practice papers, grade handwritten answers, and plan a balanced weekly schedule.",
    url: "/",
  },
  twitter: {
    card: "summary",
    title: "Inundation — Turn a flood of school papers into a clear plan.",
    description:
      "Scan papers, generate practice tests, grade handwritten answers, and build a balanced daily schedule.",
  },
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F7F5F0" },
    { media: "(prefers-color-scheme: dark)", color: "#141412" },
  ],
};

const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('theme');var d=s==='dark'||(!s&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${instrumentSerif.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script
          nonce={nonce}
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
      </head>
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[120] focus:rounded-[4px] focus:border focus:border-ink focus:bg-surface focus:px-4 focus:py-2 focus:font-mono focus:text-xs focus:font-medium focus:text-ink focus:shadow-[3px_3px_0px_var(--shadow-ink)]"
        >
          Skip to content
        </a>
        <Suspense fallback={null}>
          <NavigationProgressBar />
        </Suspense>
        {children}
      </body>
    </html>
  );
}
