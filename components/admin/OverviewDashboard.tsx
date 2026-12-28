"use client";

import { useState } from "react";
import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { EditorialError } from "@/components/EditorialUI";
import type { AdminOverviewData } from "@/lib/admin-overview";

interface OverviewDashboardProps {
  initialData: AdminOverviewData;
}

const TYPE_STYLES: Record<"SCAN" | "TEST" | "GRADE", string> = {
  SCAN: "border-ink text-ink",
  TEST: "border-ink-muted text-ink-muted",
  GRADE: "border-accent text-accent",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function OverviewDashboard({ initialData }: OverviewDashboardProps) {
  const [data, setData] = useState<AdminOverviewData>(initialData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRefresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Could not refresh overview metrics.");
      }
      const next = (await res.json()) as AdminOverviewData;
      setData(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to refresh metrics.");
    } finally {
      setLoading(false);
    }
  };

  const maxSubjectCount = Math.max(1, ...data.topSubjects.map((s) => s.count));
  const maxDaily = Math.max(
    1,
    ...data.dailyActivity.map((d) => Math.max(d.signups, d.aiEvents))
  );

  const kpiCards = [
    {
      label: "TOTAL USERS",
      value: data.kpis.totalUsers,
      detail: `+${data.kpis.newUsers7d} joined · ${data.kpis.activeUsers7d} active (7d)`,
    },
    {
      label: "ADMINS / SUSPENDED",
      value: `${data.kpis.adminCount} / ${data.kpis.suspendedCount}`,
      detail: "active admins · suspended",
    },
    {
      label: "AI CALLS (24H)",
      value: data.kpis.aiCalls24h,
      detail: `${data.kpis.aiErrors24h} error(s) · ${data.kpis.openTickets} open ticket(s)`,
    },
    {
      label: "PAPER SCANS",
      value: data.kpis.totalScans,
      detail: "ScanAnalysis records",
    },
    {
      label: "PRACTICE TESTS",
      value: data.kpis.totalTests,
      detail: "PracticeTest papers",
    },
    {
      label: "GRADED / SCHEDULE",
      value: `${data.kpis.totalGrades} / ${data.kpis.totalScheduleItems}`,
      detail:
        data.kpis.avgScorePercent !== null
          ? `Avg score ${data.kpis.avgScorePercent}% · saved blocks`
          : "No graded attempts yet",
    },
  ];

  const healthRows = [
    {
      label: "PostgreSQL (Neon)",
      ok: data.health.dbConnected,
      detail: `${data.health.dbLatencyMs}ms ping`,
    },
    {
      label: "AI Provider Chain",
      ok: data.health.mistralConfigured,
      detail: data.health.mistralConfigured
        ? `Configured: ${data.health.mistralKeySource}`
        : "Missing (set GEMINI_API_KEY or OPENROUTER_API_KEY)",
    },
    {
      label: "Google OAuth Provider",
      ok: data.health.googleOAuthConfigured,
      detail: data.health.googleOAuthConfigured ? "Configured" : "Missing",
    },
    {
      label: "Auth Session Secret",
      ok: data.health.authSecretConfigured,
      detail: data.health.authSecretConfigured ? "Configured" : "Missing",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
          ENV: {data.health.nodeEnv.toUpperCase()} · LIVE DATABASE SNAPSHOT
        </p>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-[4px] border border-ink bg-surface px-3.5 py-2 font-mono text-xs font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-paper disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {loading ? "REFRESHING..." : "REFRESH"}
        </button>
      </div>

      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}

      <section
        aria-label="Platform metrics"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
      >
        {kpiCards.map((card) => (
          <div
            key={card.label}
            className="rounded-sm border border-ink bg-surface p-5 shadow-[3px_3px_0px_var(--shadow-ink)]"
          >
            <p className="font-mono text-[10px] uppercase tracking-widest text-ink-muted">
              {card.label}
            </p>
            <p className="mt-2 font-serif text-4xl tracking-tight text-ink">
              {card.value}
            </p>
            <p className="mt-1 font-mono text-[11px] text-ink-muted">{card.detail}</p>
          </div>
        ))}
      </section>

      <section className="rounded-sm border border-rule bg-surface p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-4">
          <h2 className="font-serif text-2xl text-ink">7-Day Activity Pulse</h2>
          <div className="flex items-center gap-4 font-mono text-[10px] uppercase tracking-wider text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 bg-ink" /> Signups
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 bg-accent-btn" /> AI Calls
            </span>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-7 gap-3">
          {data.dailyActivity.map((day) => {
            const signupHeight =
              day.signups > 0 ? Math.max(10, Math.round((day.signups / maxDaily) * 100)) : 2;
            const aiHeight =
              day.aiEvents > 0 ? Math.max(10, Math.round((day.aiEvents / maxDaily) * 100)) : 2;
            return (
              <div key={day.date} className="flex flex-col items-center gap-2">
                <div className="flex h-24 w-full items-end justify-center gap-1.5 border-b border-rule px-1">
                  <div
                    title={`${day.signups} signup(s)`}
                    className={`w-3 ${day.signups > 0 ? "bg-ink" : "bg-rule"}`}
                    style={{ height: `${signupHeight}%` }}
                  />
                  <div
                    title={`${day.aiEvents} AI call(s)`}
                    className={`w-3 ${day.aiEvents > 0 ? "bg-accent-btn" : "bg-rule"}`}
                    style={{ height: `${aiHeight}%` }}
                  />
                </div>
                <span className="font-mono text-[10px] text-ink-muted">{day.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-sm border border-rule bg-surface p-6 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-rule pb-4">
            <h2 className="font-serif text-2xl text-ink">Recent Activity</h2>
            <Link
              href="/admin/activity"
              className="font-mono text-[11px] uppercase tracking-wider text-ink underline underline-offset-4 hover:text-accent"
            >
              INSPECT ALL →
            </Link>
          </div>

          {data.recentActivity.length === 0 ? (
            <p className="py-10 text-center font-mono text-xs text-ink-muted">
              NO SCANS, TESTS, OR GRADED ATTEMPTS RECORDED YET.
            </p>
          ) : (
            <ul className="divide-y divide-rule">
              {data.recentActivity.map((item) => (
                <li
                  key={`${item.type}-${item.id}`}
                  className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${TYPE_STYLES[item.type]}`}
                      >
                        {item.type}
                      </span>
                      <span className="truncate text-sm font-medium text-ink">
                        {item.title}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-ink-muted">
                      <Link
                        href={`/admin/users/${item.userId}`}
                        className="hover:text-accent hover:underline"
                      >
                        {item.userEmail}
                      </Link>{" "}
                      · {item.meta}
                    </p>
                  </div>
                  <span className="shrink-0 font-mono text-[11px] text-ink-muted">
                    {formatDate(item.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-6">
          <section className="rounded-sm border border-rule bg-surface p-6">
            <h2 className="border-b border-rule pb-4 font-serif text-2xl text-ink">
              System Health
            </h2>
            <ul className="mt-3 divide-y divide-rule">
              {healthRows.map((row) => (
                <li key={row.label} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="text-sm font-medium text-ink">{row.label}</p>
                    <p className="font-mono text-[10px] text-ink-muted">{row.detail}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                      row.ok
                        ? "border-ink bg-paper text-ink"
                        : "border-accent bg-surface text-accent"
                    }`}
                  >
                    {row.ok ? "OK" : "WARN"}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-sm border border-rule bg-surface p-6">
            <h2 className="border-b border-rule pb-4 font-serif text-2xl text-ink">
              Top Subjects
            </h2>
            {data.topSubjects.length === 0 ? (
              <p className="py-6 text-center font-mono text-xs text-ink-muted">
                NO SUBJECT DATA YET
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {data.topSubjects.map((s) => {
                  const widthPct = Math.max(8, Math.round((s.count / maxSubjectCount) * 100));
                  return (
                    <li key={s.subject}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="truncate font-medium text-ink">
                          {s.subject}
                        </span>
                        <span className="font-mono text-ink-muted">{s.count}</span>
                      </div>
                      <div className="mt-1 h-1.5 w-full bg-rule">
                        <div
                          className="h-full bg-accent-btn"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
