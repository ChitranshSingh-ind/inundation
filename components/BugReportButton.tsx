"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Bug, X } from "lucide-react";
import { EditorialError, EditorialLoading } from "@/components/EditorialUI";

type TicketCategory = "BUG" | "AI_ERROR" | "UI" | "AUTH" | "OTHER";
type TicketSeverity = "LOW" | "MEDIUM" | "HIGH";

interface UserTicket {
  id: string;
  title: string;
  category: TicketCategory;
  severity: TicketSeverity;
  pageUrl: string;
  description: string;
  status: "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED";
  adminNote: string | null;
  createdAt: string;
}

const STATUS_STYLES: Record<UserTicket["status"], string> = {
  OPEN: "border-accent text-accent",
  IN_PROGRESS: "border-gold text-gold",
  RESOLVED: "border-forest text-forest",
  CLOSED: "border-rule text-ink-muted",
};

interface BugReportButtonProps {
  variant?: "desktop" | "mobile";
  onOpen?: () => void;
}

export function BugReportButton({
  variant = "desktop",
  onOpen,
}: BugReportButtonProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"new" | "mine">("new");

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<TicketCategory>("BUG");
  const [severity, setSeverity] = useState<TicketSeverity>("MEDIUM");
  const [description, setDescription] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{
    id: string;
    notified: boolean;
    channels: string[];
    fallbackEmail: string;
    title: string;
    description: string;
  } | null>(null);

  const [myTickets, setMyTickets] = useState<UserTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [ticketsError, setTicketsError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || tab !== "mine") return;
    let active = true;
    fetch("/api/tickets", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error ?? "Could not load your tickets.");
        }
        return (await res.json()) as { tickets?: UserTicket[] };
      })
      .then((data) => {
        if (active) setMyTickets(data.tickets ?? []);
      })
      .catch((err) => {
        if (active) {
          setTicketsError(
            err instanceof Error ? err.message : "Failed to load tickets."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingTickets(false);
      });
    return () => {
      active = false;
    };
  }, [open, tab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const openModal = () => {
    setError(null);
    setSuccess(null);
    setTab("new");
    setOpen(true);
    onOpen?.();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 3) {
      setError("Please enter a short bug title (at least 3 characters).");
      return;
    }
    if (description.trim().length < 10) {
      setError("Please describe what happened in at least 10 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const pageUrl =
        typeof window !== "undefined"
          ? `${pathname}${window.location.search}`
          : pathname;
      const userAgent =
        typeof navigator !== "undefined"
          ? navigator.userAgent.slice(0, 280)
          : undefined;

      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          severity,
          pageUrl,
          description: description.trim(),
          userAgent,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ticket?: { id: string };
        notified?: boolean;
        channels?: string[];
        fallbackEmail?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Could not submit ticket. Please try again.");
        return;
      }

      setSuccess({
        id: data.ticket?.id ?? "submitted",
        notified: Boolean(data.notified),
        channels: Array.isArray(data.channels) ? data.channels : [],
        fallbackEmail: data.fallbackEmail || "chitranshsingh4174@gmail.com",
        title: title.trim(),
        description: description.trim(),
      });
      setTitle("");
      setDescription("");
      setCategory("BUG");
      setSeverity("MEDIUM");
    } catch {
      setError("Network error while submitting ticket. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const mailtoHref = success
    ? `mailto:${encodeURIComponent(success.fallbackEmail)}?subject=${encodeURIComponent(
        `[Inundation Bug] ${success.title}`
      )}&body=${encodeURIComponent(
        `Ticket ID: ${success.id}\nPage: ${pathname}\n\n${success.description}`
      )}`
    : "";

  return (
    <>
      {variant === "desktop" ? (
        <button
          type="button"
          onClick={openModal}
          className="inline-flex items-center gap-1.5 rounded-[4px] border border-rule bg-surface px-2.5 py-1.5 font-mono text-[11px] font-medium text-ink-muted transition-colors duration-150 hover:border-accent hover:text-accent cursor-pointer"
          aria-label="Report a bug"
        >
          <Bug className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">REPORT BUG</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={openModal}
          className="flex w-full items-center gap-2 py-3 text-left font-mono text-xs font-medium uppercase tracking-wider text-accent hover:underline cursor-pointer"
        >
          <Bug className="h-3.5 w-3.5" />
          Report a Bug / Add Ticket
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bug-ticket-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-sm border border-ink bg-surface p-6 shadow-[6px_6px_0px_var(--shadow-ink)]">
            <div className="flex items-start justify-between gap-4 border-b border-rule pb-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-widest text-accent">
                  SUPPORT · BUG TICKET
                </p>
                <h2
                  id="bug-ticket-title"
                  className="mt-1 font-serif text-2xl text-ink"
                >
                  Report a bug.
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close bug report modal"
                className="rounded-[2px] border border-rule p-1.5 text-ink-muted hover:border-ink hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex gap-2 border-b border-dashed border-rule pb-3">
              <button
                type="button"
                onClick={() => {
                  setTab("new");
                  setError(null);
                }}
                className={`rounded-[4px] border px-3 py-1.5 font-mono text-[11px] uppercase cursor-pointer ${
                  tab === "new"
                    ? "border-ink bg-ink text-paper"
                    : "border-rule bg-paper text-ink-muted hover:border-ink"
                }`}
              >
                New Ticket
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoadingTickets(true);
                  setTicketsError(null);
                  setTab("mine");
                }}
                className={`rounded-[4px] border px-3 py-1.5 font-mono text-[11px] uppercase cursor-pointer ${
                  tab === "mine"
                    ? "border-ink bg-ink text-paper"
                    : "border-rule bg-paper text-ink-muted hover:border-ink"
                }`}
              >
                My Tickets
              </button>
            </div>

            {tab === "new" ? (
              success ? (
                <div className="mt-5 space-y-4">
                  <div className="rounded-sm border border-forest bg-paper p-4">
                    <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-forest">
                      TICKET SUBMITTED
                    </p>
                    <p className="mt-1.5 text-sm font-medium text-ink">
                      Thanks for reporting this — your ticket has been logged.
                    </p>
                    <p className="mt-2 font-mono text-[11px] text-ink-muted">
                      ID: {success.id}
                      {success.notified
                        ? ` · Alert sent via ${success.channels.join(", ").toUpperCase()}`
                        : " · Saved for admin review"}
                    </p>
                  </div>

                  {!success.notified && (
                    <a
                      href={mailtoHref}
                      className="inline-flex w-full items-center justify-center rounded-[4px] border border-ink bg-surface px-4 py-2 font-mono text-xs font-medium text-ink hover:bg-ink hover:text-paper"
                    >
                      Also send via Email App →
                    </a>
                  )}

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setSuccess(null)}
                      className="font-mono text-xs text-ink-muted underline underline-offset-4 hover:text-ink cursor-pointer"
                    >
                      SUBMIT ANOTHER
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="rounded-[4px] bg-ink px-4 py-2 font-mono text-xs font-medium text-paper hover:bg-accent-btn hover:text-accent-btn-ink cursor-pointer"
                    >
                      DONE
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                  {error && (
                    <EditorialError
                      message={error}
                      onDismiss={() => setError(null)}
                    />
                  )}

                  <label className="block">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      SHORT TITLE
                    </span>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Photo upload fails on /scan"
                      className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                        CATEGORY
                      </span>
                      <select
                        value={category}
                        onChange={(e) =>
                          setCategory(e.target.value as TicketCategory)
                        }
                        className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-xs font-medium text-ink"
                      >
                        <option value="BUG">Bug / Crash</option>
                        <option value="AI_ERROR">AI / Scan Error</option>
                        <option value="UI">UI / Layout</option>
                        <option value="AUTH">Sign-In / Account</option>
                        <option value="OTHER">Other</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                        SEVERITY
                      </span>
                      <select
                        value={severity}
                        onChange={(e) =>
                          setSeverity(e.target.value as TicketSeverity)
                        }
                        className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-xs font-medium text-ink"
                      >
                        <option value="LOW">Low</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HIGH">High (Blocking)</option>
                      </select>
                    </label>
                  </div>

                  <label className="block">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                      WHAT HAPPENED?
                    </span>
                    <textarea
                      required
                      rows={4}
                      maxLength={2000}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe the steps, what you expected, and any error text shown..."
                      className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
                    />
                  </label>

                  <p className="font-mono text-[10px] text-ink-muted">
                    AUTO-ATTACHED PAGE: {pathname}
                  </p>

                  <div className="flex items-center justify-end gap-3 border-t border-dashed border-rule pt-4">
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="rounded-[4px] border border-rule px-4 py-2 font-mono text-xs text-ink-muted hover:border-ink hover:text-ink cursor-pointer"
                    >
                      CANCEL
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-[4px] bg-accent-btn px-5 py-2 text-sm font-medium text-accent-btn-ink hover:bg-accent-btn-hover disabled:opacity-50 cursor-pointer"
                    >
                      {submitting ? "Sending..." : "Submit Bug Ticket"}
                    </button>
                  </div>
                </form>
              )
            ) : (
              <div className="mt-5">
                {ticketsError && (
                  <div className="mb-3">
                    <EditorialError
                      message={ticketsError}
                      onDismiss={() => setTicketsError(null)}
                    />
                  </div>
                )}
                {loadingTickets ? (
                  <EditorialLoading label="LOADING YOUR TICKETS..." />
                ) : myTickets.length === 0 ? (
                  <p className="rounded-[2px] border border-dashed border-rule bg-paper py-8 text-center font-mono text-xs text-ink-muted">
                    YOU HAVEN&apos;T SUBMITTED ANY TICKETS YET.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {myTickets.map((t) => (
                      <li
                        key={t.id}
                        className="rounded-[2px] border border-rule bg-paper p-3.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[10px] text-ink-muted">
                            {t.category} · {t.severity} ·{" "}
                            {new Date(t.createdAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                          <span
                            className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${STATUS_STYLES[t.status]}`}
                          >
                            {t.status.replace("_", " ")}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-ink">
                          {t.title}
                        </p>
                        <p className="mt-1 text-xs text-ink-muted">
                          {t.description}
                        </p>
                        {t.adminNote && (
                          <div className="mt-2 border-t border-dashed border-rule pt-2 text-xs text-forest">
                            <span className="font-mono text-[9px] font-semibold uppercase">
                              ADMIN NOTE:{" "}
                            </span>
                            {t.adminNote}
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
