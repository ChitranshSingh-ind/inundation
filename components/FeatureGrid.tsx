import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  FileSpreadsheet,
  Lock,
  ScanSearch,
} from "lucide-react";

const CORE_FEATURES = [
  {
    title: "Paper Scanner & Priority Plan",
    description:
      "Snap or upload worksheets, class notes, and past tests to extract topics and rank what needs attention first.",
    href: "/scan",
    cta: "Open Paper Scanner",
    icon: ScanSearch,
    accent: "text-indigo-600 bg-indigo-50",
  },
  {
    title: "Custom Practice Test Generator",
    description:
      "Turn weak topics into structured multiple-choice and short-answer quizzes tailored to your subject and difficulty.",
    href: "/tests",
    cta: "Generate a Test",
    icon: FileSpreadsheet,
    accent: "text-sky-600 bg-sky-50",
  },
  {
    title: "Handwritten Answer Grader",
    description:
      "Upload photos of your written solutions for question-by-question feedback, error types, and next-step tips.",
    href: "/grade",
    cta: "Grade Answers",
    icon: ClipboardCheck,
    accent: "text-teal-600 bg-teal-50",
  },
  {
    title: "Daily Schedule & Obligations",
    description:
      "Fit high-priority revision blocks around classes, sports, clubs, family time, and sleep—never overpacked.",
    href: "/schedule",
    cta: "Plan Your Day",
    icon: CalendarDays,
    accent: "text-emerald-600 bg-emerald-50",
  },
];

/** 4-card Core Features Grid linking to /scan, /tests, /grade, and /schedule. */
export function FeatureGrid() {
  return (
    <section id="features" className="scroll-mt-20 bg-slate-50 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-600">
              Core Tools
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Everything you need in one calm workspace
            </h2>
          </div>

          <div className="inline-flex items-center gap-2 self-start rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-2xs sm:self-auto">
            <Lock className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
            <span>All student data is synced securely to your account via Google Sign-In</span>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
          {CORE_FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <Link
                key={feature.href}
                href={feature.href}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-xl ${feature.accent}`}
                    >
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-500">
                      {feature.href}
                    </span>
                  </div>

                  <h3 className="mt-5 text-lg font-semibold text-slate-900 group-hover:text-indigo-700">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>

                <div className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600">
                  <span>{feature.cta}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
