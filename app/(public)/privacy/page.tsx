import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Inundation handles student accounts, uploaded study materials, and privacy controls.",
};

export default function PrivacyPage() {
  return (
    <div className="flex min-h-[calc(100vh-4rem)] flex-col bg-paper">
      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto w-full max-w-4xl flex-1 px-6 py-16 lg:px-8 focus:outline-none"
      >
        <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
          LEGAL · PRIVACY POLICY
        </p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight text-ink sm:text-5xl">
          Privacy Policy
        </h1>
        <p className="mt-3 font-mono text-xs text-ink-muted">
          LAST UPDATED: DECEMBER 28, 2026
        </p>

        <div className="mt-10 space-y-8 border-t border-rule pt-8 text-sm leading-relaxed text-ink">
          <section>
            <h2 className="font-serif text-2xl text-ink">
              1. Information We Collect
            </h2>
            <p className="mt-2 text-ink-muted">
              When you sign in with Google or create an account with email and
              password, Inundation saves only the account details needed to keep
              your study workspace private: your name, email address, and profile
              image (if provided by Google). We do not ask for phone numbers,
              payment details, or other sensitive personal identifiers.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">
              2. Study Materials &amp; AI Processing
            </h2>
            <p className="mt-2 text-ink-muted">
              Photos of worksheets, class notes, and handwritten answers you
              upload are processed by AI services to generate weak-topic
              summaries, practice questions, grading feedback, and weekly study
              plans, and next-test forecasts. Depending on availability, requests
              may be processed by{" "}
              <span className="font-medium text-ink">Google Gemini</span>,{" "}
              <span className="font-medium text-ink">OpenRouter</span>, or{" "}
              <span className="font-medium text-ink">Mistral AI</span>. Your
              saved study records, study profile, learned test-maker habits,
              obligations note, scores, and schedule stay private to your
              account.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">
              3. Sessions &amp; Cookies
            </h2>
            <p className="mt-2 text-ink-muted">
              Inundation uses essential sign-in cookies only to keep you logged
              in across your workspace pages (Scan, Tests, Grade, Schedule,
              Predict, Progress, and Settings). We do not use advertising or
              cross-site tracking cookies.
            </p>
          </section>

          <section>
            <h2 className="font-serif text-2xl text-ink">
              4. Your Controls &amp; Contact
            </h2>
            <p className="mt-2 text-ink-muted">
              We never sell or rent student data. You can download a copy of your
              study records, reset learned memory, delete individual scans, tests,
              reports, or forecasts, or permanently delete your account at any
              time inside{" "}
              <Link
                href="/settings"
                className="text-ink underline underline-offset-4 hover:text-accent"
              >
                Account &amp; Privacy Settings
              </Link>
              . For any privacy questions, email{" "}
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
