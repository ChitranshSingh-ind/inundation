"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EditorialError, EditorialLoading, PageHeader } from "@/components/EditorialUI";
import type { DailyQuotaStatus } from "@/lib/daily-quota";
import type { StudentProfileDTO } from "@/lib/student-memory";

interface ProgressData {
  summary: {
    totalScans: number;
    totalTests: number;
    totalGrades: number;
    avgScorePercent: number | null;
    scheduleBlocks: number;
    openTickets: number;
    highPriorityTopics: number;
  };
  subjects: Array<{ subject: string; count: number }>;
  weakTopics: Array<{
    scanId: string;
    subject: string;
    topic: string;
    priority: string;
    reason: string;
  }>;
  scoreTrend: Array<{
    id: string;
    title: string;
    score: number;
    total: number;
    percent: number;
    createdAt: string;
  }>;
  quota?: DailyQuotaStatus | null;
  studentProfile?: StudentProfileDTO | null;
  recentRecords: {
    scans: Array<{ id: string; title: string; createdAt: string }>;
    tests: Array<{ id: string; title: string; createdAt: string }>;
    grades: Array<{ id: string; title: string; createdAt: string }>;
  };
}

export default function ProgressPage() {
  const [data, setData] = useState<ProgressData | null>(null);
  const [recordTab, setRecordTab] = useState<"scans" | "tests" | "grades">("scans");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleDeleteRecord = async (
    type: "scan" | "test" | "grade",
    id: string
  ) => {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/history/${type}/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Could not delete record.");
      }
      setConfirmDeleteId(null);
      setRefreshTick((t) => t + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    let active = true;
    fetch("/api/progress", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Could not load your study progress.");
        }
        return (await res.json()) as ProgressData;
      })
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load progress.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshTick]);

  const maxSubject = Math.max(1, ...(data?.subjects.map((s) => s.count) ?? [1]));

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl space-y-8 px-6 py-12 sm:py-16 lg:px-8 focus:outline-none">
      <PageHeader
        indexLabel="06 / PROGRESS"
        title="Study progress."
        subtitle="Track your saved paper scans, practice tests, grading trends, subject coverage, and priority weak topics across your study ledger."
      />

      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}
      {loading && <EditorialLoading label="COMPILING PROGRESS LEDGER" />}

      {!loading && data && (
        <>
          <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                label: "SCANS SAVED",
                value: data.summary.totalScans,
                detail: `${data.summary.highPriorityTopics} P1 weak topic(s)`,
              },
              {
                label: "PRACTICE TESTS",
                value: data.summary.totalTests,
                detail: "Generated & stored",
              },
              {
                label: "AVERAGE SCORE",
                value:
                  data.summary.avgScorePercent !== null
                    ? `${data.summary.avgScorePercent}%`
                    : "—",
                detail: `${data.summary.totalGrades} graded attempt(s)`,
              },
              {
                label: "SCHEDULE BLOCKS",
                value: data.summary.scheduleBlocks,
                detail:
                  data.summary.openTickets > 0
                    ? `${data.summary.openTickets} open bug ticket(s)`
                    : "Active daily/weekly plan",
              },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-sm border border-ink bg-surface p-5 shadow-[3px_3px_0px_var(--shadow-ink)]"
              >
                <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
                  {card.label}
                </p>
                <p className="mt-2 font-serif text-4xl tracking-tight text-ink">
                  {card.value}
                </p>
                <p className="mt-1 font-mono text-[11px] text-ink-muted">{card.detail}</p>
              </div>
            ))}
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-sm border border-rule bg-surface p-6 lg:col-span-2">
              <div className="flex items-center justify-between border-b border-rule pb-4">
                <h2 className="font-serif text-2xl text-ink">Score Trend</h2>
                <Link
                  href="/grade"
                  className="font-mono text-[11px] uppercase tracking-wider text-ink underline underline-offset-4 hover:text-accent"
                >
                  OPEN GRADER →
                </Link>
              </div>

              {data.scoreTrend.length === 0 ? (
                <p className="py-10 text-center font-mono text-xs text-ink-muted">
                  NO GRADED ATTEMPTS YET. COMPLETE A PRACTICE PAPER TO TRACK PROGRESS.
                </p>
              ) : (
                <div className="mt-6 flex items-end gap-3 overflow-x-auto pb-2">
                  {data.scoreTrend.map((point) => (
                    <Link
                      key={point.id}
                      href={`/grade?attemptId=${point.id}`}
                      title={`${point.title} — ${point.score}/${point.total} (${point.percent}%)`}
                      className="group flex min-w-[54px] flex-1 flex-col items-center gap-2"
                    >
                      <span className="font-mono text-[11px] text-ink-muted group-hover:text-accent">
                        {point.percent}%
                      </span>
                      <div className="flex h-36 w-full max-w-[44px] items-end border-b border-ink bg-paper">
                        <div
                          className="w-full bg-accent-btn transition-opacity group-hover:opacity-85"
                          style={{ height: `${Math.max(6, point.percent)}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px] text-ink-muted">
                        {new Date(point.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-sm border border-rule bg-surface p-6">
              <h2 className="border-b border-rule pb-4 font-serif text-2xl text-ink">
                Subject Focus
              </h2>
              {data.subjects.length === 0 ? (
                <p className="py-8 text-center font-mono text-xs text-ink-muted">
                  NO SUBJECTS LOGGED YET.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {data.subjects.map((item) => (
                    <li key={item.subject}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-ink">
                          {item.subject}
                        </span>
                        <span className="font-mono text-ink-muted">{item.count}</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full bg-rule">
                        <div
                          className="h-full bg-ink"
                          style={{
                            width: `${Math.max(10, Math.round((item.count / maxSubject) * 100))}%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {(data.quota || data.studentProfile) && (
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {data.studentProfile && (
                <div className="rounded-sm border border-rule bg-surface p-6 lg:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
                        LONGITUDINAL LEARNING MEMORY
                      </p>
                      <h2 className="mt-1 font-serif text-2xl text-ink">
                        Test-Maker Profile
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-4">
                      <Link
                        href="/predict"
                        className="font-mono text-[11px] uppercase tracking-wider text-accent underline underline-offset-4 hover:text-ink"
                      >
                        FORECAST NEXT TEST →
                      </Link>
                      <Link
                        href="/settings"
                        className="font-mono text-[11px] uppercase tracking-wider text-ink underline underline-offset-4 hover:text-accent"
                      >
                        EDIT PROFILE →
                      </Link>
                    </div>
                  </div>

                  {data.studentProfile.teacherStyle.papersAnalyzed === 0 &&
                  data.studentProfile.weakTopics.length === 0 ? (
                    <p className="py-6 font-mono text-xs text-ink-muted">
                      Keep uploading past tests and grading papers — Inundation learns
                      your teacher&apos;s habits, recurring traps, and your weak areas
                      over time.
                    </p>
                  ) : (
                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <p className="font-mono text-[11px] uppercase tracking-wider text-accent">
                          LEARNED HABITS ({data.studentProfile.teacherStyle.papersAnalyzed} PAPER
                          {data.studentProfile.teacherStyle.papersAnalyzed === 1 ? "" : "S"})
                        </p>
                        <ul className="mt-2 space-y-1.5 text-xs text-ink">
                          {data.studentProfile.teacherStyle.questionHabits.length > 0 ? (
                            data.studentProfile.teacherStyle.questionHabits
                              .slice(0, 4)
                              .map((h, i) => <li key={i}>• {h}</li>)
                          ) : (
                            <li className="text-ink-muted">
                              Scan another past test to surface habit notes.
                            </li>
                          )}
                        </ul>
                      </div>
                      <div>
                        <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                          FAVORITE TESTED TOPICS
                        </p>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {data.studentProfile.teacherStyle.recurringTopics.length > 0 ? (
                            data.studentProfile.teacherStyle.recurringTopics
                              .slice(0, 6)
                              .map((topic, i) => (
                                <span
                                  key={i}
                                  className="rounded-[2px] border border-rule bg-paper px-2 py-0.5 font-mono text-[11px] text-ink"
                                >
                                  {topic}
                                </span>
                              ))
                          ) : (
                            <span className="font-mono text-[11px] text-ink-muted">—</span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {data.quota && (
                <div className="rounded-sm border border-ink bg-surface p-6 shadow-[3px_3px_0px_var(--shadow-ink)]">
                  <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
                    DAILY ALLOWANCE
                  </p>
                  <p className="mt-2 font-serif text-3xl text-ink">
                    {data.quota.exempt
                      ? "Unlimited"
                      : `${data.quota.remaining ?? 0} left`}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-ink-muted">
                    {data.quota.exempt
                      ? "Exempt from daily cap"
                      : `${data.quota.used} / ${data.quota.limit} used today (resets UTC)`}
                  </p>
                  {!data.quota.exempt && (
                    <div className="mt-4 h-2 w-full overflow-hidden rounded-[2px] bg-rule">
                      <div
                        className="h-full bg-accent-btn"
                        style={{
                          width: `${Math.min(100, Math.round((data.quota.used / Math.max(1, data.quota.limit)) * 100))}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          <section className="rounded-sm border border-ink bg-surface p-6 shadow-[3px_3px_0px_var(--shadow-ink)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
                  FROM YOUR RECENT SCANS
                </p>
                <h2 className="mt-1 font-serif text-2xl text-ink">
                  Priority Weak Topics Queue
                </h2>
              </div>
              <Link
                href="/tests"
                className="rounded-[4px] bg-accent-btn px-4 py-2 font-mono text-xs font-medium text-accent-btn-ink hover:bg-accent-btn-hover"
              >
                PRACTICE NOW →
              </Link>
            </div>

            {data.weakTopics.length === 0 ? (
              <p className="py-8 text-center font-mono text-xs text-ink-muted">
                NO HIGH OR MEDIUM PRIORITY TOPICS YET. UPLOAD A WORKSHEET IN{" "}
                <Link href="/scan" className="text-ink underline">
                  SCAN
                </Link>{" "}
                TO GET STARTED.
              </p>
            ) : (
              <ul className="divide-y divide-dashed divide-rule">
                {data.weakTopics.map((topic, idx) => (
                  <li
                    key={`${topic.scanId}-${idx}`}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[11px] font-semibold ${
                            topic.priority === "HIGH"
                              ? "border-accent text-accent"
                              : "border-gold text-gold"
                          }`}
                        >
                          {topic.priority}
                        </span>
                        <span className="font-mono text-[11px] uppercase text-ink-muted">
                          {topic.subject}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-ink">
                        {topic.topic}
                      </p>
                      {topic.reason && (
                        <p className="mt-0.5 text-xs text-ink-muted">{topic.reason}</p>
                      )}
                    </div>
                    <Link
                      href={`/tests?scanId=${encodeURIComponent(topic.scanId)}`}
                      className="shrink-0 font-mono text-xs text-ink underline underline-offset-4 hover:text-accent"
                    >
                      DRILL TOPIC →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-sm border border-rule bg-surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-4">
              <h2 className="font-serif text-2xl text-ink">Saved Study Archive</h2>
              <div className="flex gap-2">
                {(["scans", "tests", "grades"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setRecordTab(tab)}
                    className={`rounded-[4px] border px-3 py-1 font-mono text-[11px] uppercase cursor-pointer ${
                      recordTab === tab
                        ? "border-ink bg-ink text-paper"
                        : "border-rule bg-paper text-ink-muted hover:border-ink hover:text-ink"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {data.recentRecords[recordTab].length === 0 ? (
              <p className="py-8 text-center font-mono text-xs text-ink-muted">
                NO SAVED {recordTab.toUpperCase()} YET.
              </p>
            ) : (
              <ul className="divide-y divide-dashed divide-rule">
                {data.recentRecords[recordTab].map((item) => {
                  const delType =
                    recordTab === "scans"
                      ? "scan"
                      : recordTab === "tests"
                        ? "test"
                        : "grade";
                  const openHref =
                    recordTab === "scans"
                      ? "/scan"
                      : recordTab === "tests"
                        ? `/grade?testId=${item.id}`
                        : `/grade?attemptId=${item.id}`;
                  return (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-ink">{item.title}</p>
                        <p className="font-mono text-[11px] text-ink-muted">
                          {new Date(item.createdAt).toLocaleString("en-US")}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[11px]">
                        <Link
                          href={openHref}
                          className="text-ink underline underline-offset-4 hover:text-accent"
                        >
                          OPEN →
                        </Link>
                        {confirmDeleteId === item.id ? (
                          <>
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => handleDeleteRecord(delType, item.id)}
                              className="rounded-[2px] bg-accent-btn px-2 py-0.5 text-accent-btn-ink hover:bg-accent-btn-hover disabled:opacity-40 cursor-pointer"
                            >
                              {deletingId === item.id ? "DELETING..." : "CONFIRM"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-ink-muted hover:text-ink cursor-pointer"
                            >
                              CANCEL
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="text-accent hover:underline cursor-pointer"
                          >
                            DELETE
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
