"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Search, Trash2 } from "lucide-react";
import { EditorialError, EditorialLoading } from "@/components/EditorialUI";

type ActivityTab = "scans" | "tests" | "grades" | "schedules";

interface ActivityItem {
  id: string;
  title: string;
  subtitle: string;
  user: { id: string; name: string | null; email: string };
  payload: unknown;
  createdAt: string;
}

const DELETE_TYPE_MAP: Record<ActivityTab, "scan" | "test" | "grade" | "schedule"> = {
  scans: "scan",
  tests: "test",
  grades: "grade",
  schedules: "schedule",
};

const TAB_LABELS: Record<ActivityTab, string> = {
  scans: "Scans",
  tests: "Practice Tests",
  grades: "Graded Attempts",
  schedules: "Schedules",
};

function FormattedPayload({ tab, payload }: { tab: ActivityTab; payload: unknown }) {
  if (tab === "scans") {
    const scanTopics = Array.isArray(payload)
      ? payload
      : payload && typeof payload === "object" && "topics" in payload && Array.isArray((payload as { topics?: unknown }).topics)
        ? ((payload as { topics: unknown[] }).topics)
        : [];
    const summary =
      payload && typeof payload === "object" && "summary" in payload && typeof (payload as { summary?: unknown }).summary === "string"
        ? (payload as { summary: string }).summary
        : null;

    if (scanTopics.length > 0 || summary) {
      return (
        <div className="mt-4 divide-y divide-dashed divide-rule rounded-[2px] border border-rule bg-paper">
          {summary && (
            <p className="p-3 text-xs italic text-ink-muted">{summary}</p>
          )}
          {scanTopics.map((t, idx) => {
            const item = t as {
              index?: string;
              subject?: string;
              topic?: string;
              priority?: string;
              spottedMistakes?: string;
            };
            return (
              <div key={idx} className="p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="font-medium text-ink">
                    {item.index ?? String(idx + 1).padStart(2, "0")}. {item.topic ?? "Topic"}
                  </strong>
                  <span className="font-mono text-[10px] font-semibold text-accent">
                    {item.priority ?? "MED"}
                  </span>
                </div>
                {item.spottedMistakes && (
                  <p className="mt-1 text-ink-muted">{item.spottedMistakes}</p>
                )}
              </div>
            );
          })}
        </div>
      );
    }
  }

  if (tab === "tests" && Array.isArray(payload)) {
    return (
      <div className="mt-4 divide-y divide-dashed divide-rule rounded-[2px] border border-rule bg-paper">
        {payload.map((q, idx) => {
          const item = q as {
            number?: string;
            type?: string;
            marks?: number;
            prompt?: string;
            options?: string[];
          };
          return (
            <div key={idx} className="p-3 text-xs">
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-ink-muted">
                <span>
                  Q{item.number ?? idx + 1} · {item.type ?? "SHORT"}
                </span>
                <span>[{item.marks ?? 0} marks]</span>
              </div>
              <p className="mt-1 text-ink">{item.prompt}</p>
              {Array.isArray(item.options) && item.options.length > 0 && (
                <p className="mt-1 font-mono text-[10px] text-ink-muted">
                  {item.options.join("  |  ")}
                </p>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (tab === "grades" && payload && typeof payload === "object") {
    const obj = payload as {
      feedback?: Array<{ number?: string; earned?: number; maxMarks?: number; errorType?: string; feedback?: string }>;
      improvementPlan?: string[];
    };
    return (
      <div className="mt-4 space-y-3 rounded-[2px] border border-rule bg-paper p-4 text-xs">
        {Array.isArray(obj.feedback) && (
          <ul className="divide-y divide-dashed divide-rule">
            {obj.feedback.map((row, idx) => (
              <li key={idx} className="py-2 first:pt-0">
                <span className="font-mono font-semibold text-ink">
                  Q{row.number ?? idx + 1} ({row.earned ?? 0}/{row.maxMarks ?? 0})
                </span>{" "}
                <span className="ml-1 font-mono text-[10px] text-accent">
                  [{row.errorType ?? "CHECK"}]
                </span>
                <p className="mt-0.5 text-ink-muted">{row.feedback}</p>
              </li>
            ))}
          </ul>
        )}
        {Array.isArray(obj.improvementPlan) && obj.improvementPlan.length > 0 && (
          <div className="border-t border-rule pt-2">
            <p className="font-mono text-[10px] font-semibold uppercase text-ink-muted">
              Improvement Plan
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-ink">
              {obj.improvementPlan.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  if (tab === "schedules" && payload && typeof payload === "object") {
    const obj = payload as {
      detail?: string;
      category?: string;
      dayOfWeek?: string;
      priority?: string;
      startTime?: string;
      endTime?: string;
    };
    return (
      <div className="mt-4 rounded-[2px] border border-rule bg-paper p-4 font-mono text-xs text-ink">
        <p>
          {obj.startTime}–{obj.endTime} · {obj.category} · {obj.dayOfWeek} · {obj.priority}
        </p>
        {obj.detail && <p className="mt-1 font-sans text-ink-muted">{obj.detail}</p>}
      </div>
    );
  }

  return (
    <pre className="mt-4 max-h-80 overflow-auto rounded-[2px] border border-rule bg-paper p-4 font-mono text-[11px] leading-relaxed text-ink">
      {JSON.stringify(payload, null, 2)}
    </pre>
  );
}

export function ActivityInspector() {
  const [tab, setTab] = useState<ActivityTab>("scans");
  const [queryInput, setQueryInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      type: tab,
      page: String(page),
      limit: "20",
    });
    if (searchQuery) params.set("q", searchQuery);

    fetch(`/api/admin/activity?${params.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Failed to load activity records.");
        }
        return (await res.json()) as {
          items: ActivityItem[];
          pagination: { total: number; totalPages: number };
        };
      })
      .then((data) => {
        if (!active) return;
        setItems(data.items);
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
        if (page > data.pagination.totalPages) {
          setPage(data.pagination.totalPages);
        }
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load records.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, refreshTick, searchQuery, tab]);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/activity/${DELETE_TYPE_MAP[tab]}/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "Could not delete item.");
      }
      setConfirmDeleteId(null);
      setExpandedId((prev) => (prev === id ? null : prev));
      setLoading(true);
      if (items.length === 1 && page > 1) {
        setPage((p) => p - 1);
      } else {
        setRefreshTick((t) => t + 1);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deletion failed.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-sm border border-rule bg-surface p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {(["scans", "tests", "grades", "schedules"] as ActivityTab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setLoading(true);
                setTab(t);
                setPage(1);
                setExpandedId(null);
                setConfirmDeleteId(null);
              }}
              className={`rounded-[4px] border px-3.5 py-2 font-mono text-xs uppercase cursor-pointer ${
                tab === t
                  ? "border-ink bg-ink text-paper"
                  : "border-rule bg-paper text-ink-muted hover:border-ink hover:text-ink"
              }`}
            >
              {TAB_LABELS[t]}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setLoading(true);
            setPage(1);
            setSearchQuery(queryInput.trim());
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1 sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Filter by subject, title, or email..."
              className="w-full rounded-[2px] border border-rule bg-paper py-2 pr-3 pl-9 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-[4px] bg-ink px-4 py-2 font-mono text-xs font-medium text-paper hover:bg-accent-btn hover:text-accent-btn-ink cursor-pointer"
          >
            FILTER
          </button>
        </form>
      </div>

      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}
      {loading && <EditorialLoading label="LOADING ACTIVITY LEDGER" />}

      {!loading && (
        <div className="rounded-sm border border-ink bg-surface shadow-[3px_3px_0px_var(--shadow-ink)]">
          {items.length === 0 ? (
            <p className="px-6 py-12 text-center font-mono text-xs text-ink-muted">
              NO {tab.toUpperCase()} RECORDS FOUND.
            </p>
          ) : (
            <ul className="divide-y divide-rule">
              {items.map((item) => {
                const expanded = expandedId === item.id;
                const confirming = confirmDeleteId === item.id;
                return (
                  <li key={item.id} className="p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-medium text-ink">{item.title}</p>
                        <p className="mt-1 font-mono text-[11px] text-ink-muted">
                          {item.subtitle} ·{" "}
                          <Link
                            href={`/admin/users/${item.user.id}`}
                            className="hover:text-accent hover:underline"
                          >
                            {item.user.email}
                          </Link>{" "}
                          · {new Date(item.createdAt).toLocaleString("en-US")}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : item.id)}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-rule bg-paper px-2.5 py-1.5 font-mono text-[11px] text-ink hover:border-ink cursor-pointer"
                        >
                          {expanded ? (
                            <>
                              HIDE <ChevronUp className="h-3.5 w-3.5" />
                            </>
                          ) : (
                            <>
                              PREVIEW <ChevronDown className="h-3.5 w-3.5" />
                            </>
                          )}
                        </button>

                        {confirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => handleDelete(item.id)}
                              className="rounded-[4px] bg-accent-btn px-2.5 py-1.5 font-mono text-[11px] font-semibold text-accent-btn-ink hover:bg-accent-btn-hover disabled:opacity-50 cursor-pointer"
                            >
                              {deletingId === item.id ? "DELETING..." : "CONFIRM"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-[4px] border border-rule px-2 py-1.5 font-mono text-[11px] text-ink-muted hover:text-ink cursor-pointer"
                            >
                              CANCEL
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label="Delete item"
                            className="inline-flex items-center gap-1 rounded-[4px] border border-accent/60 bg-surface px-2.5 py-1.5 font-mono text-[11px] text-accent hover:bg-accent-btn hover:text-accent-btn-ink cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" /> DELETE
                          </button>
                        )}
                      </div>
                    </div>

                    {expanded && <FormattedPayload tab={tab} payload={item.payload} />}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <div className="flex items-center justify-between font-mono text-xs text-ink-muted">
        <span>
          {total} record(s) · Page {page} of {totalPages}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => {
              setLoading(true);
              setPage((p) => Math.max(1, p - 1));
            }}
            className="rounded-[4px] border border-rule bg-surface px-3 py-1.5 text-ink hover:border-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            ← PREV
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => {
              setLoading(true);
              setPage((p) => Math.min(totalPages, p + 1));
            }}
            className="rounded-[4px] border border-rule bg-surface px-3 py-1.5 text-ink hover:border-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            NEXT →
          </button>
        </div>
      </div>
    </div>
  );
}
