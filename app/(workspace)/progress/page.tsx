"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EditorialError, EditorialLoading, PageHeader } from "@/components/EditorialUI";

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
    <main className="mx-auto max-w-6xl space-y-8 px-6 py-12 sm:py-16 lg:px-8">
      <PageHeader
        indexLabel="05 / PROGRESS"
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
                className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-5 shadow-[3px_3px_0px_#1A1A18]"
              >
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#5C5A54]">
                  {card.label}
                </p>
                <p className="mt-2 font-serif text-4xl tracking-tight text-[#1A1A18]">
                  {card.value}
                </p>
                <p className="mt-1 font-mono text-[11px] text-[#5C5A54]">{card.detail}</p>
              </div>
            ))}
          </section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-6 lg:col-span-2">
              <div className="flex items-center justify-between border-b border-[#DCD8CF] pb-4">
                <h2 className="font-serif text-2xl text-[#1A1A18]">Score Trend</h2>
                <Link
                  href="/grade"
                  className="font-mono text-[11px] uppercase tracking-wider text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A]"
                >
                  OPEN GRADER →
                </Link>
              </div>

              {data.scoreTrend.length === 0 ? (
                <p className="py-10 text-center font-mono text-xs text-[#5C5A54]">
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
                      <span className="font-mono text-[10px] text-[#5C5A54] group-hover:text-[#D94E2A]">
                        {point.percent}%
                      </span>
                      <div className="flex h-36 w-full max-w-[44px] items-end border-b border-[#1A1A18] bg-[#F7F5F0]">
                        <div
                          className="w-full bg-[#D94E2A] transition-opacity group-hover:opacity-85"
                          style={{ height: `${Math.max(6, point.percent)}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-[#5C5A54]">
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

            <section className="rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-6">
              <h2 className="border-b border-[#DCD8CF] pb-4 font-serif text-2xl text-[#1A1A18]">
                Subject Focus
              </h2>
              {data.subjects.length === 0 ? (
                <p className="py-8 text-center font-mono text-xs text-[#5C5A54]">
                  NO SUBJECTS LOGGED YET.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {data.subjects.map((item) => (
                    <li key={item.subject}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-[#1A1A18]">
                          {item.subject}
                        </span>
                        <span className="font-mono text-[#5C5A54]">{item.count}</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full bg-[#DCD8CF]">
                        <div
                          className="h-full bg-[#1A1A18]"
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

          <section className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-6 shadow-[3px_3px_0px_#1A1A18]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCD8CF] pb-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-[#5C5A54]">
                  FROM YOUR RECENT SCANS
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#1A1A18]">
                  Priority Weak Topics Queue
                </h2>
              </div>
              <Link
                href="/tests"
                className="rounded-[4px] bg-[#D94E2A] px-4 py-2 font-mono text-xs font-medium text-[#FAF8F4] hover:bg-[#BF4120]"
              >
                PRACTICE NOW →
              </Link>
            </div>

            {data.weakTopics.length === 0 ? (
              <p className="py-8 text-center font-mono text-xs text-[#5C5A54]">
                NO HIGH OR MEDIUM PRIORITY TOPICS YET. UPLOAD A WORKSHEET IN{" "}
                <Link href="/scan" className="text-[#1A1A18] underline">
                  SCAN
                </Link>{" "}
                TO GET STARTED.
              </p>
            ) : (
              <ul className="divide-y divide-dashed divide-[#DCD8CF]">
                {data.weakTopics.map((topic, idx) => (
                  <li
                    key={`${topic.scanId}-${idx}`}
                    className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                            topic.priority === "HIGH"
                              ? "border-[#D94E2A] text-[#D94E2A]"
                              : "border-[#B8860B] text-[#B8860B]"
                          }`}
                        >
                          {topic.priority}
                        </span>
                        <span className="font-mono text-[10px] uppercase text-[#5C5A54]">
                          {topic.subject}
                        </span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#1A1A18]">
                        {topic.topic}
                      </p>
                      {topic.reason && (
                        <p className="mt-0.5 text-xs text-[#5C5A54]">{topic.reason}</p>
                      )}
                    </div>
                    <Link
                      href={`/tests?scanId=${encodeURIComponent(topic.scanId)}`}
                      className="shrink-0 font-mono text-xs text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A]"
                    >
                      DRILL TOPIC →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCD8CF] pb-4">
              <h2 className="font-serif text-2xl text-[#1A1A18]">Saved Study Archive</h2>
              <div className="flex gap-2">
                {(["scans", "tests", "grades"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setRecordTab(tab)}
                    className={`rounded-[4px] border px-3 py-1 font-mono text-[11px] uppercase cursor-pointer ${
                      recordTab === tab
                        ? "border-[#1A1A18] bg-[#1A1A18] text-[#FAF8F4]"
                        : "border-[#DCD8CF] bg-[#F7F5F0] text-[#5C5A54] hover:border-[#1A1A18] hover:text-[#1A1A18]"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {data.recentRecords[recordTab].length === 0 ? (
              <p className="py-8 text-center font-mono text-xs text-[#5C5A54]">
                NO SAVED {recordTab.toUpperCase()} YET.
              </p>
            ) : (
              <ul className="divide-y divide-dashed divide-[#DCD8CF]">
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
                        <p className="font-medium text-[#1A1A18]">{item.title}</p>
                        <p className="font-mono text-[10px] text-[#5C5A54]">
                          {new Date(item.createdAt).toLocaleString("en-US")}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 font-mono text-[11px]">
                        <Link
                          href={openHref}
                          className="text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A]"
                        >
                          OPEN →
                        </Link>
                        {confirmDeleteId === item.id ? (
                          <>
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => handleDeleteRecord(delType, item.id)}
                              className="rounded-[2px] bg-[#D94E2A] px-2 py-0.5 text-[#FAF8F4] hover:bg-[#BF4120] disabled:opacity-40 cursor-pointer"
                            >
                              {deletingId === item.id ? "DELETING..." : "CONFIRM"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-[#5C5A54] hover:text-[#1A1A18] cursor-pointer"
                            >
                              CANCEL
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="text-[#D94E2A] hover:underline cursor-pointer"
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
