import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service for using Inundation.",
};

export default function TermsPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-paper">
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-4xl flex-1 px-6 py-16 lg:px-8 focus:outline-none"
      >
        <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
          LEGAL · TERMS OF SERVICE
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight text-ink sm:text-5xl">
          Terms of Service
        </h1>
        <p className="mt-3 font-mono text-xs text-ink-muted">
          LAST UPDATED: DECEMBER 28, 2026
        </p>

        <div className="mt-10 space-y-8 border-t border-rule pt-8 text-sm leading-relaxed text-ink">
          <section>
            <h2 className="font-serif text-2xl text-ink">
              1. Educational Purpose
            </h2>
            <p className="mt-2 text-ink-muted">
              Inundation is an educational study companion designed to help
              students organize revision priorities, practice with custom tests,
              review handwritten answers, and plan balanced daily schedules.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">
              2. AI-Generated Feedback
            </h2>
            <p className="mt-2 text-ink-muted">
              Topic rankings, practice questions, grading feedback, and study
              plans are generated with AI assistance and may occasionally contain
              mistakes. Always verify important academic answers with your
              teachers, textbooks, or official marking schemes.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">
              3. Acceptable Use
            </h2>
            <p className="mt-2 text-ink-muted">
              You agree to upload only your own school notes, worksheets, or
              practice answers, and not to disrupt the service, attempt
              unauthorized access to other students&apos; accounts, or submit
              harmful content.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">
              4. Availability &amp; Contact
            </h2>
            <p className="mt-2 text-ink-muted">
              Inundation is provided &ldquo;as is&rdquo; without warranty of
              uninterrupted availability. For support or feedback, email{" "}
              <a
                href="mailto:chitranshsingh4174@gmail.com"
                className="font-mono text-xs text-ink underline underline-offset-4 hover:text-accent"
              >
                chitranshsingh4174@gmail.com
              </a>
              .
            </p>
          </section>
        </div>

        <div className="mt-12 border-t border-rule pt-6">
          <Link
            href="/"
            className="font-mono text-xs text-ink underline underline-offset-4 hover:text-accent"
          >
            ← BACK TO HOME
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
