"use client";

import { useEffect, useState } from "react";
import { Search, Trash2 } from "lucide-react";
import { EditorialError, EditorialLoading } from "@/components/EditorialUI";

type TicketStatus = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";

interface AdminBugTicket {
  id: string;
  userId: string | null;
  userEmail: string;
  userName: string | null;
  title: string;
  category: string;
  severity: "LOW" | "MEDIUM" | "HIGH";
  pageUrl: string;
  description: string;
  userAgent: string | null;
  status: TicketStatus;
  adminNote: string | null;
  notifiedVia: string[];
  createdAt: string;
  updatedAt: string;
}

const STATUS_BADGE: Record<TicketStatus, string> = {
  OPEN: "border-[#D94E2A] bg-[#D94E2A]/10 text-[#D94E2A]",
  IN_PROGRESS: "border-[#B8860B] text-[#B8860B]",
  RESOLVED: "border-[#1E4D3B] text-[#1E4D3B]",
  CLOSED: "border-[#DCD8CF] text-[#5C5A54]",
};

export function TicketsManager() {
  const [tickets, setTickets] = useState<AdminBugTicket[]>([]);
  const [statusFilter, setStatusFilter] = useState<"ALL" | TicketStatus>("ALL");
  const [queryInput, setQueryInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [channels, setChannels] = useState<string[]>([]);
  const [recipientEmail, setRecipientEmail] = useState("");
  const [tablePending, setTablePending] = useState(false);

  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      status: statusFilter,
      page: String(page),
      limit: "20",
    });
    if (searchQuery) params.set("q", searchQuery);

    fetch(`/api/admin/tickets?${params.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? "Failed to load bug tickets.");
        }
        return (await res.json()) as {
          tickets: AdminBugTicket[];
          tablePending?: boolean;
          notifications?: { channels: string[]; recipientEmail: string };
          pagination: { total: number; totalPages: number };
        };
      })
      .then((data) => {
        if (!active) return;
        setTickets(data.tickets);
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
        setTablePending(Boolean(data.tablePending));
        if (data.notifications) {
          setChannels(data.notifications.channels);
          setRecipientEmail(data.notifications.recipientEmail);
        }
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Could not load tickets.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, refreshTick, searchQuery, statusFilter]);

  const handleUpdate = async (
    id: string,
    payload: { status?: TicketStatus; adminNote?: string }
  ) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/tickets/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ticket?: { status: TicketStatus; adminNote: string | null; updatedAt: string };
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Update failed.");
      setTickets((prev) =>
        prev.map((t) =>
          t.id === id && data.ticket
            ? { ...t, status: data.ticket.status, adminNote: data.ticket.adminNote, updatedAt: data.ticket.updatedAt }
            : t
        )
      );
      setNotice("Ticket updated and logged to audit history.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update ticket.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/tickets/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Delete failed.");
      }
      setNotice("Ticket deleted.");
      setLoading(true);
      setRefreshTick((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete ticket.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] px-4 py-3 font-mono text-[11px] text-[#5C5A54]">
        ALERT TARGET:{" "}
        <span className="text-[#1A1A18]">{recipientEmail || "chitranshsingh4174@gmail.com"}</span>{" "}
        · ACTIVE CHANNELS:{" "}
        <span className={channels.length > 0 ? "text-[#1E4D3B]" : "text-[#D94E2A]"}>
          {channels.length > 0
            ? channels.join(", ").toUpperCase()
            : "NONE (SET RESEND_API_KEY, BUG_REPORT_WEBHOOK_URL, OR TELEGRAM_BOT_TOKEN)"}
        </span>
      </div>

      {tablePending && (
        <div className="rounded-sm border border-[#B8860B] bg-[#FAF8F4] px-4 py-3 text-xs text-[#1A1A18]">
          <strong>Database table pending:</strong> Run{" "}
          <code className="font-mono">npx prisma db push</code> against Neon to
          enable persistent bug ticket storage. Email/webhook alerts still send immediately.
        </div>
      )}

      <div className="flex flex-col gap-3 rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-4 lg:flex-row lg:items-center lg:justify-between">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setLoading(true);
            setPage(1);
            setSearchQuery(queryInput.trim());
          }}
          className="flex flex-1 gap-2"
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5C5A54]" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search title, description, or reporter email..."
              className="w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] py-2 pr-3 pl-9 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-[4px] bg-[#1A1A18] px-4 py-2 font-mono text-xs font-medium text-[#FAF8F4] hover:bg-[#D94E2A] cursor-pointer"
          >
            SEARCH
          </button>
        </form>

        <select
          aria-label="Filter tickets by status"
          value={statusFilter}
          onChange={(e) => {
            setLoading(true);
            setPage(1);
            setStatusFilter(e.target.value as "ALL" | TicketStatus);
          }}
          className="rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 font-mono text-xs text-[#1A1A18]"
        >
          <option value="ALL">ALL STATUSES</option>
          <option value="OPEN">OPEN</option>
          <option value="IN_PROGRESS">IN PROGRESS</option>
          <option value="RESOLVED">RESOLVED</option>
          <option value="CLOSED">CLOSED</option>
        </select>
      </div>

      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}
      {notice && (
        <div
          role="status"
          className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] px-4 py-3 font-mono text-xs text-[#1A1A18]"
        >
          ✓ {notice}
        </div>
      )}
      {loading && <EditorialLoading label="LOADING BUG TICKETS" />}

      {!loading && (
        <div className="space-y-4">
          {tickets.length === 0 ? (
            <p className="rounded-sm border border-dashed border-[#DCD8CF] bg-[#FAF8F4] py-12 text-center font-mono text-xs text-[#5C5A54]">
              NO BUG TICKETS MATCH THIS FILTER.
            </p>
          ) : (
            tickets.map((t) => {
              const draft = noteDrafts[t.id] ?? t.adminNote ?? "";
              return (
                <article
                  key={t.id}
                  className="space-y-3 rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-5 shadow-[3px_3px_0px_#1A1A18]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
                        <span
                          className={`rounded-[2px] border px-2 py-0.5 font-semibold uppercase ${STATUS_BADGE[t.status]}`}
                        >
                          {t.status.replace("_", " ")}
                        </span>
                        <span className="font-semibold text-[#1A1A18]">
                          {t.severity}
                        </span>
                        <span className="text-[#5C5A54]">
                          · {t.category} · {t.pageUrl || "N/A"}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-serif text-2xl text-[#1A1A18]">
                        {t.title}
                      </h3>
                      <p className="mt-0.5 font-mono text-[11px] text-[#5C5A54]">
                        {t.userName ?? "User"} ({t.userEmail}) ·{" "}
                        {new Date(t.createdAt).toLocaleString("en-US")}
                        {t.notifiedVia.length > 0
                          ? ` · Alerted: ${t.notifiedVia.join(", ")}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Change status for ${t.title}`}
                        value={t.status}
                        disabled={busyId === t.id}
                        onChange={(e) =>
                          handleUpdate(t.id, {
                            status: e.target.value as TicketStatus,
                          })
                        }
                        className="rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-2.5 py-1.5 font-mono text-[11px] text-[#1A1A18]"
                      >
                        <option value="OPEN">OPEN</option>
                        <option value="IN_PROGRESS">IN PROGRESS</option>
                        <option value="RESOLVED">RESOLVED</option>
                        <option value="CLOSED">CLOSED</option>
                      </select>

                      <button
                        type="button"
                        disabled={busyId === t.id}
                        onClick={() => handleDelete(t.id)}
                        aria-label={`Delete ticket ${t.title}`}
                        className="inline-flex items-center gap-1 rounded-[4px] border border-[#D94E2A]/60 px-2.5 py-1.5 font-mono text-[11px] text-[#D94E2A] hover:bg-[#D94E2A] hover:text-[#FAF8F4] disabled:opacity-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <p className="whitespace-pre-wrap rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] p-3 text-sm text-[#1A1A18]">
                    {t.description}
                  </p>

                  {t.userAgent && (
                    <p className="truncate font-mono text-[10px] text-[#5C5A54]">
                      UA: {t.userAgent}
                    </p>
                  )}

                  <div className="flex flex-col gap-2 pt-1 sm:flex-row">
                    <input
                      type="text"
                      maxLength={1000}
                      value={draft}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({
                          ...prev,
                          [t.id]: e.target.value,
                        }))
                      }
                      placeholder="Reply note shown to the reporter in My Tickets..."
                      className="flex-1 rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-1.5 text-xs text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => handleUpdate(t.id, { adminNote: draft.trim() })}
                      className="rounded-[4px] bg-[#1A1A18] px-3.5 py-1.5 font-mono text-[11px] font-medium text-[#FAF8F4] hover:bg-[#D94E2A] disabled:opacity-50 cursor-pointer"
                    >
                      SAVE NOTE
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      )}

      <div className="flex items-center justify-between font-mono text-xs text-[#5C5A54]">
        <span>
          {total} ticket(s) · Page {page} of {totalPages}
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
