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
];

/** Numbered editorial workflow rendered as a ruled horizontal ledger. */
export function StudyLoop() {
  return (
    <section id="workflow" className="scroll-mt-16 bg-[#F7F5F0] py-20">
      <div id="tools" className="scroll-mt-20 mx-auto max-w-6xl px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 pb-10 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
              THE CLOSED STUDY LOOP
            </p>
            <h2 className="mt-2 font-serif text-3xl tracking-tight text-[#1A1A18] sm:text-4xl">
              Four deliberate steps, start to finish.
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-[#5C5A54]">
            Select any stage below to open its workspace. Every step feeds
            directly into the next.
          </p>
        </div>

        <div className="border-y border-[#DCD8CF] divide-y divide-[#DCD8CF]">
          {WORKFLOW_STEPS.map((step) => (
            <Link
              key={step.number}
              href={step.href}
              className="group grid grid-cols-1 items-baseline gap-3 py-6 transition-colors duration-150 ease-out hover:bg-[#FAF8F4] sm:grid-cols-12 sm:gap-6 sm:px-3 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1A1A18]"
            >
              {/* Index Number */}
              <div className="sm:col-span-2">
                <span className="font-mono text-sm font-medium text-[#5C5A54] transition-colors duration-150 group-hover:text-[#D94E2A]">
                  {step.number}
                </span>
              </div>

              {/* Step Title */}
              <div className="sm:col-span-3 transition-transform duration-150 ease-out group-hover:translate-x-1.5">
                <h3 className="font-serif text-2xl tracking-tight text-[#1A1A18]">
                  {step.title}
                </h3>
              </div>

              {/* Description */}
              <div className="sm:col-span-5 transition-transform duration-150 ease-out group-hover:translate-x-1.5">
                <p className="text-sm leading-relaxed text-[#5C5A54]">
                  {step.description}
                </p>
              </div>

              {/* Route & Arrow */}
              <div className="flex items-center justify-between sm:col-span-2 sm:justify-end sm:gap-3">
                <span className="font-mono text-xs text-[#5C5A54]">
                  {step.routeLabel}
                </span>
                <span
                  aria-hidden="true"
                  className="font-mono text-base text-[#1A1A18] opacity-60 transition-all duration-150 ease-out group-hover:translate-x-1 group-hover:text-[#D94E2A] group-hover:opacity-100"
                >
                  →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
