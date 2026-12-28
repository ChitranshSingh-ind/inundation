import Link from "next/link";

interface WorkflowStep {
  number: string;
  title: string;
  description: string;
  href: string;
  routeLabel: string;
}

const WORKFLOW_STEPS: WorkflowStep[] = [
  {
    number: "01",
    title: "Scan",
    description:
      "Upload photos of worksheets, notes, or past tests. Spot weak topics immediately.",
    href: "/scan",
    routeLabel: "/scan",
  },
  {
    number: "02",
    title: "Test",
    description:
      "Generate targeted MCQ and short-answer practice papers matched to your gaps.",
    href: "/tests",
    routeLabel: "/tests",
  },
  {
    number: "03",
    title: "Grade",
    description:
      "Photograph handwritten answers to get line-by-line scoring and mistake types.",
    href: "/grade",
    routeLabel: "/grade",
  },
  {
    number: "04",
    title: "Schedule",
    description:
      "Map high-priority revision into real free slots around school, clubs, and rest.",
    href: "/schedule",
    routeLabel: "/schedule",
  },
  {
    number: "05",
    title: "Predict",
    description:
      "Forecast likely next-test topics, teacher traps, and sample prompts from your past papers.",
    href: "/predict",
    routeLabel: "/predict",
  },
  {
    number: "06",
    title: "Progress",
    description:
      "Review subject mastery, learned test-maker habits, and your saved study archive.",
    href: "/progress",
    routeLabel: "/progress",
  },
];

/** Numbered editorial workflow rendered as a ruled horizontal ledger. */
export function StudyLoop() {
  return (
    <section id="workflow" className="scroll-mt-16 bg-paper py-20">
      <div className="mx-auto max-w-6xl px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 pb-10 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
              THE CLOSED STUDY LOOP
            </p>
            <h2 className="mt-2 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
              Six connected steps, start to finish.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-ink-muted">
            Select any stage to open your workspace. Sign in is required to keep
            your papers and scores private.
          </p>
        </div>

        <div className="divide-y divide-rule border-y border-rule">
          {WORKFLOW_STEPS.map((step) => (
            <Link
              key={step.number}
              href={step.href}
              className="group grid grid-cols-1 items-baseline gap-3 py-6 transition-colors duration-150 ease-out hover:bg-surface sm:grid-cols-12 sm:gap-6 sm:px-3 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink"
            >
              {/* Index Number */}
              <div className="sm:col-span-2">
                <span className="font-mono text-sm font-medium text-ink-muted transition-colors duration-150 group-hover:text-accent">
                  {step.number}
                </span>
              </div>

              {/* Step Title */}
              <div className="transition-transform duration-150 ease-out group-hover:translate-x-1.5 sm:col-span-3">
                <h3 className="font-serif text-2xl tracking-tight text-ink">
                  {step.title}
                </h3>
              </div>

              {/* Description */}
              <div className="transition-transform duration-150 ease-out group-hover:translate-x-1.5 sm:col-span-5">
                <p className="text-sm leading-relaxed text-ink-muted">
                  {step.description}
                </p>
              </div>

              {/* Route & Arrow */}
              <div className="flex items-center justify-between sm:col-span-2 sm:justify-end sm:gap-3">
                <span className="font-mono text-xs text-ink-muted">
                  {step.routeLabel}
                </span>
                <span
                  aria-hidden="true"
                  className="font-mono text-base text-ink opacity-60 transition-all duration-150 ease-out group-hover:translate-x-1 group-hover:text-accent group-hover:opacity-100"
                >
                  →
                </span>
              </div>
            </Link>
          ))}
        </div>

        {/* Bottom CTA Band */}
        <div className="mt-14 flex flex-col justify-between gap-6 rounded-sm border border-ink bg-surface p-6 shadow-[4px_4px_0px_var(--shadow-ink)] sm:flex-row sm:items-center sm:p-8">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
              READY TO START?
            </p>
            <h3 className="mt-1.5 font-serif text-2xl tracking-tight text-ink sm:text-3xl">
              Open your private study ledger in seconds.
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="rounded-[4px] bg-accent-btn px-5 py-2.5 text-sm font-medium text-accent-btn-ink transition-colors duration-150 hover:bg-accent-btn-hover active:bg-accent-btn-active focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              Create free account
            </Link>
            <Link
              href="/signin"
              className="rounded-[4px] border border-ink bg-paper px-5 py-2.5 text-sm font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
