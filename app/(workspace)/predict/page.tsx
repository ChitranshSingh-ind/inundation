"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, Trash2 } from "lucide-react";
import {
  EditorialError,
  EditorialLoading,
  PageHeader,
} from "@/components/EditorialUI";
import type { DailyQuotaStatus } from "@/lib/daily-quota";
import { formatMathText } from "@/lib/format-math";
import type { StudentProfileDTO } from "@/lib/student-memory";

interface PredictionPayload {
  summary: string;
  predictedDifficultyMix: { easy: number; medium: number; hard: number };
  predictedTopics: Array<{
    topic: string;
    likelihoodPct: number;
    expectedFormat: "MCQ" | "SHORT" | "LONG" | "MIXED";
    expectedMarks: number;
    teacherAngle: string;
    studentStatus: "WEAK" | "SHAKY" | "STRONG";
  }>;
  likelyTraps: string[];
  predictedQuestions: Array<{
    type: "MCQ" | "SHORT" | "LONG";
    marks: number;
    topicTag: string;
    prompt: string;
  }>;
  gamePlan: string[];
  basisScans: number;
  basisGrades: number;
}

interface PredictionRecord {
  id: string;
  subject: string;
  examTitle: string;
  confidence: "LOW" | "MEDIUM" | "HIGH";
  readinessScore: number;
  payload: PredictionPayload;
  createdAt: string;
}

const STATUS_BADGE: Record<string, string> = {
  WEAK: "border-accent text-accent",
  SHAKY: "border-gold text-gold",
  STRONG: "border-forest/60 text-forest",
};

const CONFIDENCE_BADGE: Record<string, string> = {
  LOW: "border-gold text-gold",
  MEDIUM: "border-ink text-ink",
  HIGH: "border-forest text-forest",
};

export default function PredictPage() {
  const [subject, setSubject] = useState("Mathematics");
  const [examTitle, setExamTitle] = useState("");
  const [syllabusNotes, setSyllabusNotes] = useState("");
  const [availableSubjects, setAvailableSubjects] = useState<string[]>([]);
  const [basis, setBasis] = useState({ scans: 0, tests: 0, grades: 0 });
  const [studentProfile, setStudentProfile] = useState<StudentProfileDTO | null>(null);
  const [quota, setQuota] = useState<DailyQuotaStatus | null>(null);

  const [predictions, setPredictions] = useState<PredictionRecord[]>([]);
  const [active, setActive] = useState<PredictionRecord | null>(null);
  const [checkedPlan, setCheckedPlan] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch("/api/predict", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Could not load test predictions.");
        }
        return (await res.json()) as {
          predictions: PredictionRecord[];
          latest: PredictionRecord | null;
          availableSubjects: string[];
          basis: { scans: number; tests: number; grades: number };
          studentProfile: StudentProfileDTO | null;
          quota: DailyQuotaStatus | null;
        };
      })
      .then((data) => {
        if (!mounted) return;
        setPredictions(data.predictions);
        setActive(data.latest);
        setAvailableSubjects(data.availableSubjects);
        setBasis(data.basis);
        setStudentProfile(data.studentProfile);
        setQuota(data.quota);
        if (data.availableSubjects.length > 0 && !data.latest) {
          setSubject(data.availableSubjects[0]);
        } else if (data.latest) {
          setSubject(data.latest.subject);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Failed to load predictions.");
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handlePredict = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch("/api/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subject.trim() || "Mathematics",
          examTitle: examTitle.trim(),
          syllabusNotes: syllabusNotes.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        prediction?: PredictionRecord;
        quota?: DailyQuotaStatus | null;
        error?: string;
      };
      if (!res.ok || !data.prediction) {
        setError(data.error ?? "Could not generate prediction.");
        return;
      }
      setActive(data.prediction);
      setPredictions((prev) => [data.prediction!, ...prev]);
      setCheckedPlan({});
      if (data.quota !== undefined) setQuota(data.quota);
    } catch {
      setError("Network error while predicting your next test.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/history/prediction/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Could not delete prediction.");
      }
      const nextList = predictions.filter((p) => p.id !== id);
      setPredictions(nextList);
      if (active?.id === id) {
        setActive(nextList[0] ?? null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeletingId(null);
    }
  };

  const mockPaperHref = active
    ? `/tests?subject=${encodeURIComponent(active.subject)}&topics=${encodeURIComponent(
        active.payload.predictedTopics
          .slice(0, 4)
          .map((t) => t.topic)
          .join(", ")
      )}`
    : "/tests";

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto max-w-6xl space-y-8 px-6 py-12 sm:py-16 lg:px-8 focus:outline-none"
    >
      <PageHeader
        indexLabel="05 / PREDICT"
        title="Next test forecast."
        subtitle="Forecast what your teacher is most likely to ask next using your saved scans, graded mistakes, learned test-maker habits, and upcoming syllabus hints."
      />

      {/* Prediction Form Card */}
      <form
        onSubmit={handlePredict}
        className="rounded-sm border border-ink bg-surface p-6 shadow-[3px_3px_0px_var(--shadow-ink)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-4">
          <div>
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> FORECAST BRIEFING
            </p>
            <p className="mt-1 font-mono text-[11px] text-ink-muted">
              Training basis: {basis.scans} scan(s) · {basis.tests} practice paper(s) ·{" "}
              {basis.grades} graded attempt(s)
              {studentProfile?.teacherStyle.papersAnalyzed
                ? ` · ${studentProfile.teacherStyle.papersAnalyzed} paper pattern(s) learned`
                : ""}
            </p>
          </div>
          {quota && (
            <span
              className={`rounded-[2px] border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                quota.exempt
                  ? "border-forest/50 text-forest"
                  : (quota.remaining ?? 0) === 0
                    ? "border-accent text-accent"
                    : "border-rule text-ink-muted"
              }`}
            >
              {quota.exempt ? "UNLIMITED" : `${quota.remaining ?? 0} / ${quota.limit} LEFT TODAY`}
            </span>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="block">
            <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              SUBJECT
            </span>
            <input
              type="text"
              required
              maxLength={80}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Mathematics, Physics"
              list="predict-subject-options"
              className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
            />
            <datalist id="predict-subject-options">
              {availableSubjects.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </label>

          <label className="block">
            <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              UPCOMING EXAM NAME (OPTIONAL)
            </span>
            <input
              type="text"
              maxLength={120}
              value={examTitle}
              onChange={(e) => setExamTitle(e.target.value)}
              placeholder="e.g., Unit 5 Quiz, Midterm Finals"
              className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
            />
          </label>
        </div>

        <label className="mt-4 block">
          <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
            SYLLABUS OR TEACHER HINTS (OPTIONAL)
          </span>
          <textarea
            rows={2}
            maxLength={1200}
            value={syllabusNotes}
            onChange={(e) => setSyllabusNotes(e.target.value)}
            placeholder="e.g., Chapters 4–6, teacher emphasized word problems and no calculator on section A."
            className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
          />
        </label>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-muted">
            More uploaded past papers and graded attempts sharpen prediction confidence.
          </p>
          <button
            type="submit"
            disabled={generating || loading}
            className="rounded-[4px] bg-accent-btn px-5 py-2.5 text-sm font-medium text-accent-btn-ink transition-colors hover:bg-accent-btn-hover disabled:opacity-50 cursor-pointer"
          >
            {generating ? "Forecasting..." : "Predict My Next Test →"}
          </button>
        </div>
      </form>

      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}
      {(loading || generating) && (
        <EditorialLoading
          label={
            generating
              ? "ANALYZING PATTERNS & PREDICTING NEXT TEST..."
              : "LOADING TEST FORECASTS..."
          }
        />
      )}

      {!loading && active && (
        <div className="space-y-6">
          {/* Active Prediction Overview */}
          <section className="rounded-sm border border-ink bg-surface shadow-[4px_4px_0px_var(--shadow-ink)]">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-[2px] border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase ${
                      CONFIDENCE_BADGE[active.confidence] ?? CONFIDENCE_BADGE.MEDIUM
                    }`}
                  >
                    {active.confidence} CONFIDENCE
                  </span>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    {active.subject} · {new Date(active.createdAt).toLocaleDateString("en-US")}
                  </span>
                </div>
                <h2 className="mt-2 font-serif text-3xl text-ink">
                  {active.examTitle}
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
                  {formatMathText(active.payload.summary)}
                </p>
              </div>

              <div className="flex flex-col items-start gap-2 sm:items-end">
                <span className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
                  READINESS
                </span>
                <span className="font-serif text-5xl leading-none text-accent">
                  {active.readinessScore}%
                </span>
                <Link
                  href={mockPaperHref}
                  className="mt-1 rounded-[4px] bg-ink px-4 py-2 font-mono text-xs font-medium text-paper transition-colors hover:bg-accent-btn hover:text-accent-btn-ink"
                >
                  GENERATE MOCK PAPER →
                </Link>
              </div>
            </div>

            {/* Predicted Difficulty Blueprint */}
            <div className="grid grid-cols-3 divide-x divide-rule border-b border-rule bg-paper font-mono text-xs">
              <div className="px-4 py-3 text-center">
                <p className="text-[11px] text-ink-muted">EASY</p>
                <p className="mt-0.5 font-semibold text-forest">
                  {Math.round(active.payload.predictedDifficultyMix.easy)}%
                </p>
              </div>
              <div className="px-4 py-3 text-center">
                <p className="text-[11px] text-ink-muted">MEDIUM</p>
                <p className="mt-0.5 font-semibold text-gold">
                  {Math.round(active.payload.predictedDifficultyMix.medium)}%
                </p>
              </div>
              <div className="px-4 py-3 text-center">
                <p className="text-[11px] text-ink-muted">HARD</p>
                <p className="mt-0.5 font-semibold text-accent">
                  {Math.round(active.payload.predictedDifficultyMix.hard)}%
                </p>
              </div>
            </div>

            {/* Predicted Topics Table */}
            <div className="p-6">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-widest text-ink">
                HIGH-LIKELIHOOD TOPICS
              </h3>
              <ul className="mt-4 divide-y divide-dashed divide-rule">
                {active.payload.predictedTopics.map((topic, idx) => (
                  <li key={idx} className="space-y-2 py-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                            STATUS_BADGE[topic.studentStatus] ?? STATUS_BADGE.SHAKY
                          }`}
                        >
                          {topic.studentStatus}
                        </span>
                        <span className="text-sm font-semibold text-ink">
                          {formatMathText(topic.topic)}
                        </span>
                      </div>
                      <span className="font-mono text-xs text-ink-muted">
                        {topic.likelihoodPct}% LIKELY · {topic.expectedFormat} · ~
                        {topic.expectedMarks}m
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-rule">
                      <div
                        className="h-full bg-accent-btn"
                        style={{ width: `${topic.likelihoodPct}%` }}
                      />
                    </div>
                    <p className="text-xs leading-relaxed text-ink-muted">
                      {formatMathText(topic.teacherAngle)}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Likely Traps */}
            <section className="rounded-sm border border-rule bg-surface p-6">
              <h3 className="border-b border-rule pb-3 font-serif text-2xl text-ink">
                Likely Test-Maker Traps
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-ink">
                {active.payload.likelyTraps.map((trap, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1 shrink-0 font-mono text-xs text-accent">!</span>
                    <span>{formatMathText(trap)}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* 48-Hour Game Plan */}
            <section className="rounded-sm border border-rule bg-surface p-6">
              <div className="flex items-center justify-between border-b border-rule pb-3">
                <h3 className="font-serif text-2xl text-ink">48-Hour Game Plan</h3>
                <Link
                  href="/schedule"
                  className="font-mono text-[11px] uppercase text-ink underline underline-offset-4 hover:text-accent"
                >
                  SCHEDULE →
                </Link>
              </div>
              <ul className="mt-4 space-y-2.5">
                {active.payload.gamePlan.map((step, idx) => {
                  const done = Boolean(checkedPlan[idx]);
                  return (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() =>
                          setCheckedPlan((prev) => ({ ...prev, [idx]: !prev[idx] }))
                        }
                        className="flex w-full items-start gap-2.5 text-left cursor-pointer"
                      >
                        <span className="mt-0.5 w-7 shrink-0 whitespace-nowrap font-mono text-xs text-ink-muted">
                          {done ? "[×]" : "[ ]"}
                        </span>
                        <span
                          className={`text-sm leading-relaxed ${
                            done ? "text-ink-muted line-through" : "text-ink"
                          }`}
                        >
                          {formatMathText(step)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          {/* Sample Predicted Questions */}
          <section className="rounded-sm border border-rule bg-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
              <h3 className="font-serif text-2xl text-ink">
                Sample Predicted Questions
              </h3>
              <Link
                href={mockPaperHref}
                className="font-mono text-xs text-accent underline underline-offset-4 hover:text-ink"
              >
                TURN INTO FULL PRACTICE PAPER →
              </Link>
            </div>
            <ol className="mt-4 divide-y divide-dashed divide-rule">
              {active.payload.predictedQuestions.map((q, idx) => (
                <li key={idx} className="py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-ink-muted">
                    <span>
                      {String(idx + 1).padStart(2, "0")} · {q.type} · {q.topicTag}
                    </span>
                    <span>[{q.marks} MARKS]</span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink">
                    {formatMathText(q.prompt)}
                  </p>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}

      {!loading && !active && !generating && (
        <section className="rounded-sm border border-dashed border-rule bg-surface p-10 text-center">
          <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
            NO FORECASTS YET
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">
            Enter a subject above to predict likely exam topics, test-maker traps,
            and practice questions based on your scans and past scores.
          </p>
        </section>
      )}

      {/* Past Predictions Archive */}
      {predictions.length > 0 && (
        <section className="space-y-3">
          <h2 className="border-b border-rule pb-2 font-serif text-2xl text-ink">
            Saved Forecasts
          </h2>
          <ul className="divide-y divide-rule rounded-sm border border-rule bg-surface">
            {predictions.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <button
                  type="button"
                  onClick={() => {
                    setActive(item);
                    setCheckedPlan({});
                  }}
                  className="text-left cursor-pointer"
                >
                  <p className="text-sm font-medium text-ink hover:text-accent">
                    {item.examTitle}
                  </p>
                  <p className="font-mono text-[11px] text-ink-muted">
                    {item.subject} · {item.confidence} · {item.readinessScore}% ready ·{" "}
                    {new Date(item.createdAt).toLocaleDateString("en-US")}
                  </p>
                </button>
                <button
                  type="button"
                  disabled={deletingId === item.id}
                  onClick={() => handleDelete(item.id)}
                  aria-label={`Delete forecast ${item.examTitle}`}
                  className="inline-flex items-center gap-1 rounded-[4px] border border-rule px-2.5 py-1 font-mono text-[11px] text-ink-muted hover:border-accent hover:text-accent disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" aria-hidden="true" />
                  DELETE
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
