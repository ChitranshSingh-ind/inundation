import Link from "next/link";
import { Footer } from "@/components/Footer";

export const metadata = {
  title: "Terms of Service — Inundation",
  description: "Terms of Service for using the Inundation student study companion.",
};

export default function TermsPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-[#F7F5F0]">
      <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-16 lg:px-8">
        <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
          LEGAL · TERMS OF SERVICE
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight text-[#1A1A18] sm:text-5xl">
          Terms of Service
        </h1>
        <p className="mt-3 font-mono text-xs text-[#5C5A54]">
          EFFECTIVE DATE: DECEMBER 21, 2026 · INUNDATION (COSMO HACKS 2026)
        </p>

        <div className="mt-10 space-y-8 border-t border-[#DCD8CF] pt-8 text-sm leading-relaxed text-[#1A1A18]">
          <section>
            <h2 className="font-serif text-2xl text-[#1A1A18]">
              1. Educational Purpose
            </h2>
            <p className="mt-2 text-[#5C5A54]">
              Inundation is an educational study companion built for school
              students to organize revision priorities, practice with custom
              tests, review handwritten answers, and plan balanced daily
              schedules.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-[#1A1A18]">
              2. AI-Generated Feedback Disclaimer
            </h2>
            <p className="mt-2 text-[#5C5A54]">
              Revision rankings, practice questions, and grading feedback are
              generated with AI assistance and may occasionally contain errors.
              Students should verify important academic answers with their
              teachers, textbooks, or official marking schemes.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-[#1A1A18]">
              3. Acceptable Use
            </h2>
            <p className="mt-2 text-[#5C5A54]">
              You agree to upload only your own school notes, worksheets, or
              practice answers, and not to abuse rate-limited endpoints, attempt
              unauthorized access to other users&apos; data, or submit harmful
              content.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-[#1A1A18]">
              4. Availability &amp; Contact
            </h2>
            <p className="mt-2 text-[#5C5A54]">
              Inundation is provided &ldquo;as is&rdquo; for Cosmo Hacks 2026
              without warranty of uninterrupted availability. For support, reach
              out to{" "}
              <span className="font-mono text-xs text-[#1A1A18]">
                chitranshsingh4174@gmail.com
              </span>
              .
            </p>
          </section>
        </div>

        <div className="mt-12 border-t border-[#DCD8CF] pt-6">
          <Link
            href="/"
            className="font-mono text-xs text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A]"
          >
            ← BACK TO HOME
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
