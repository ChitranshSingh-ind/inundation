import Link from "next/link";
import { ArrowDownRight, CheckCircle2, Clock, ShieldCheck, Sparkles } from "lucide-react";
import { GoogleSignInButton } from "./GoogleSignInButton";

interface PlanItem {
  subject: string;
  topic: string;
  detail: string;
  badge: string;
  badgeStyle: string;
  accentBar: string;
}

const MOCK_PRIORITY_PLAN: PlanItem[] = [
  {
    subject: "Math",
    topic: "Quadratic Equations",
    detail: "2 factoring gaps spotted · 30 min focus",
    badge: "High Priority",
    badgeStyle: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
    accentBar: "bg-indigo-600",
  },
  {
    subject: "Physics",
    topic: "Motion Graphs",
    detail: "Velocity-time slope review · 20 min",
    badge: "Medium",
    badgeStyle: "bg-amber-50 text-amber-800 border-amber-200/80",
    accentBar: "bg-amber-500",
  },
  {
    subject: "Balance",
    topic: "Rest & Club Time",
    detail: "Robotics club & evening unwind · 5:00 PM+",
    badge: "Protected",
    badgeStyle: "bg-teal-50 text-teal-700 border-teal-200/80",
    accentBar: "bg-teal-600",
  },
];

/** Landing hero section with value proposition, CTAs, and mock Priority Revision Plan card. */
export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-slate-200/70 bg-gradient-to-b from-white via-slate-50/70 to-slate-50">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-14 sm:px-6 sm:py-20 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-24">
        {/* Left Column: Copy & CTAs */}
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-3.5 py-1 text-xs font-medium text-indigo-700">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cosmo Hacks 2026 · Student Study Companion</span>
          </div>

          <h1 className="mt-5 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.12]">
            Turn a flood of school papers into a clear plan.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Scan worksheets and past tests to spot weak topics, generate custom
            practice quizzes, grade your handwritten answers, and fit revision
            into a balanced daily schedule—without burning out.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <GoogleSignInButton
              label="Get Started with Google"
              variant="primary"
            />
            <Link
              href="#how-it-works"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-medium text-slate-700 shadow-xs transition-colors hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              <span>See How It Works</span>
              <ArrowDownRight className="h-4 w-4 text-slate-500" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" />
              Built for middle &amp; high school
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" aria-hidden="true" />
              Syncs securely to your Google account
            </span>
          </div>
        </div>

        {/* Right Column: Priority Revision Plan Preview Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-lg shadow-slate-200/60 sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-indigo-600">
                  Today&apos;s Snapshot
                </p>
                <h2 className="mt-0.5 text-base font-semibold text-slate-900">
                  Priority Revision Plan
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                50 min study
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {MOCK_PRIORITY_PLAN.map((item) => (
                <div
                  key={item.topic}
                  className="relative overflow-hidden rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 pl-4"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-y-0 left-0 w-1 ${item.accentBar}`}
                  />
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500">
                        {item.subject}
                      </p>
                      <p className="text-sm font-semibold text-slate-900">
                        {item.topic}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {item.detail}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${item.badgeStyle}`}
                    >
                      {item.badge}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl bg-teal-50/70 px-3.5 py-2.5 text-xs text-teal-800">
              <span>Balanced day: classes, clubs &amp; rest stay intact.</span>
              <span className="font-semibold">Ready</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
