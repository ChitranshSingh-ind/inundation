import Link from "next/link";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { RevisionLedger } from "./RevisionLedger";

/** Asymmetric split hero with editorial typography and interactive Study Ledger card. */
export function Hero() {
  return (
    <section className="paper-grid-bg border-b border-rule">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
        {/* Left Column */}
        <div className="lg:col-span-7">
          <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
            STUDENT STUDY COMPANION
          </p>

          <h1 className="mt-5 font-serif text-4xl leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-[3.5rem]">
            Turn a flood of school papers into a clear plan.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
            Scan worksheets and past tests to spot weak topics, generate custom
            practice quizzes, grade handwritten answers, and fit revision into a
            balanced daily schedule.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <GoogleSignInButton
              label="Start with Google"
              variant="vermilion"
            />
            <Link
              href="/signup"
              className="inline-flex items-center justify-center rounded-[4px] border border-ink bg-surface px-4 py-3 text-sm font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              Create account
            </Link>
            <Link
              href="#workflow"
              className="text-sm font-medium text-ink underline decoration-ink underline-offset-4 transition-colors duration-150 hover:text-accent hover:decoration-accent"
            >
              See how it works ↓
            </Link>
          </div>
        </div>

        {/* Right Column: Interactive Study Ledger Card */}
        <div className="lg:col-span-5">
          <RevisionLedger />
        </div>
      </div>
    </section>
  );
}
