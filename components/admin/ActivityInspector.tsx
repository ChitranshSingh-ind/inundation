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
        <div className="mt-4 divide-y divide-dashed divide-[#DCD8CF] rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0]">
          {summary && (
            <p className="p-3 text-xs italic text-[#5C5A54]">{summary}</p>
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
                  <strong className="font-medium text-[#1A1A18]">
                    {item.index ?? String(idx + 1).padStart(2, "0")}. {item.topic ?? "Topic"}
                  </strong>
                  <span className="font-mono text-[10px] font-semibold text-[#D94E2A]">
                    {item.priority ?? "MED"}
                  </span>
                </div>
                {item.spottedMistakes && (
                  <p className="mt-1 text-[#5C5A54]">{item.spottedMistakes}</p>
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
      <div className="mt-4 divide-y divide-dashed divide-[#DCD8CF] rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0]">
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
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#5C5A54]">
                <span>
                  Q{item.number ?? idx + 1} · {item.type ?? "SHORT"}
                </span>
                <span>[{item.marks ?? 0} marks]</span>
              </div>
              <p className="mt-1 text-[#1A1A18]">{item.prompt}</p>
              {Array.isArray(item.options) && item.options.length > 0 && (
                <p className="mt-1 font-mono text-[10px] text-[#5C5A54]">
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
      <div className="mt-4 space-y-3 rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] p-4 text-xs">
        {Array.isArray(obj.feedback) && (
          <ul className="divide-y divide-dashed divide-[#DCD8CF]">
            {obj.feedback.map((row, idx) => (
              <li key={idx} className="py-2 first:pt-0">
                <span className="font-mono font-semibold text-[#1A1A18]">
                  Q{row.number ?? idx + 1} ({row.earned ?? 0}/{row.maxMarks ?? 0})
                </span>{" "}
                <span className="ml-1 font-mono text-[10px] text-[#D94E2A]">
                  [{row.errorType ?? "CHECK"}]
                </span>
                <p className="mt-0.5 text-[#5C5A54]">{row.feedback}</p>
              </li>
            ))}
          </ul>
        )}
        {Array.isArray(obj.improvementPlan) && obj.improvementPlan.length > 0 && (
          <div className="border-t border-[#DCD8CF] pt-2">
            <p className="font-mono text-[10px] font-semibold uppercase text-[#5C5A54]">
              Improvement Plan
            </p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[#1A1A18]">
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
      <div className="mt-4 rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] p-4 font-mono text-xs text-[#1A1A18]">
        <p>
          {obj.startTime}–{obj.endTime} · {obj.category} · {obj.dayOfWeek} · {obj.priority}
        </p>
        {obj.detail && <p className="mt-1 font-sans text-[#5C5A54]">{obj.detail}</p>}
      </div>
    );
  }

  return (
    <pre className="mt-4 max-h-80 overflow-auto rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] p-4 font-mono text-[11px] leading-relaxed text-[#1A1A18]">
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
      <div className="flex flex-col gap-3 rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-4 lg:flex-row lg:items-center lg:justify-between">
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
                  ? "border-[#1A1A18] bg-[#1A1A18] text-[#FAF8F4]"
                  : "border-[#DCD8CF] bg-[#F7F5F0] text-[#5C5A54] hover:border-[#1A1A18] hover:text-[#1A1A18]"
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
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5C5A54]" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Filter by subject, title, or email..."
              className="w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] py-2 pr-3 pl-9 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-[4px] bg-[#1A1A18] px-4 py-2 font-mono text-xs font-medium text-[#FAF8F4] hover:bg-[#D94E2A] cursor-pointer"
          >
            FILTER
          </button>
        </form>
      </div>

      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}
      {loading && <EditorialLoading label="LOADING ACTIVITY LEDGER" />}

      {!loading && (
        <div className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] shadow-[3px_3px_0px_#1A1A18]">
          {items.length === 0 ? (
            <p className="px-6 py-12 text-center font-mono text-xs text-[#5C5A54]">
              NO {tab.toUpperCase()} RECORDS FOUND.
            </p>
          ) : (
            <ul className="divide-y divide-[#DCD8CF]">
              {items.map((item) => {
                const expanded = expandedId === item.id;
                const confirming = confirmDeleteId === item.id;
                return (
                  <li key={item.id} className="p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-medium text-[#1A1A18]">{item.title}</p>
                        <p className="mt-1 font-mono text-[11px] text-[#5C5A54]">
                          {item.subtitle} ·{" "}
                          <Link
                            href={`/admin/users/${item.user.id}`}
                            className="hover:text-[#D94E2A] hover:underline"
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
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#DCD8CF] bg-[#F7F5F0] px-2.5 py-1.5 font-mono text-[11px] text-[#1A1A18] hover:border-[#1A1A18] cursor-pointer"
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
                              className="rounded-[4px] bg-[#D94E2A] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#FAF8F4] hover:bg-[#BF4120] disabled:opacity-50 cursor-pointer"
                            >
                              {deletingId === item.id ? "DELETING..." : "CONFIRM"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-[4px] border border-[#DCD8CF] px-2 py-1.5 font-mono text-[11px] text-[#5C5A54] hover:text-[#1A1A18] cursor-pointer"
                            >
                              CANCEL
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label="Delete item"
                            className="inline-flex items-center gap-1 rounded-[4px] border border-[#D94E2A]/60 bg-[#FAF8F4] px-2.5 py-1.5 font-mono text-[11px] text-[#D94E2A] hover:bg-[#D94E2A] hover:text-[#FAF8F4] cursor-pointer"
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

      <div className="flex items-center justify-between font-mono text-xs text-[#5C5A54]">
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
            className="rounded-[4px] border border-[#DCD8CF] bg-[#FAF8F4] px-3 py-1.5 text-[#1A1A18] hover:border-[#1A1A18] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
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
            className="rounded-[4px] border border-[#DCD8CF] bg-[#FAF8F4] px-3 py-1.5 text-[#1A1A18] hover:border-[#1A1A18] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            NEXT →
          </button>
        </div>
      </div>
    </div>
  );
}
