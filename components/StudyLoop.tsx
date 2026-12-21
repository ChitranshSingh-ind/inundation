import { CalendarClock, CheckSquare, FileText, ScanLine } from "lucide-react";

const STUDY_STEPS = [
  {
    step: "01",
    title: "Scan Papers",
    description:
      "Upload photos of worksheets, notes, or past tests to spot weak topics and rank what to revise first.",
    icon: ScanLine,
    iconBg: "bg-indigo-50 text-indigo-600",
  },
  {
    step: "02",
    title: "Generate Tests",
    description:
      "Create custom practice quizzes matched to your weak areas and difficulty level.",
    icon: FileText,
    iconBg: "bg-sky-50 text-sky-600",
  },
  {
    step: "03",
    title: "Grade Handwriting",
    description:
      "Photograph your written answers to get scores, mistake types, and a tailored improvement plan.",
    icon: CheckSquare,
    iconBg: "bg-teal-50 text-teal-600",
  },
  {
    step: "04",
    title: "Balance Your Day",
    description:
      "Slot revision around classes, sports, clubs, family obligations, and rest.",
    icon: CalendarClock,
    iconBg: "bg-emerald-50 text-emerald-600",
  },
];

/** 4-step Closed Study Loop section ("How It Works"). */
export function StudyLoop() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-b border-slate-200/70 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
            How It Works
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            The closed study loop
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Four calm, connected steps that take you from scattered school papers
            to focused practice and protected downtime.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STUDY_STEPS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="flex flex-col rounded-2xl border border-slate-200/80 bg-slate-50/50 p-6 transition-colors hover:border-indigo-200 hover:bg-white"
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.iconBg}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-xs font-semibold tracking-wider text-slate-400">
                    STEP {item.step}
                  </span>
                </div>

                <h3 className="mt-5 text-base font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
