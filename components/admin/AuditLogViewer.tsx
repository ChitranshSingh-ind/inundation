"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { EditorialError, EditorialLoading } from "@/components/EditorialUI";

interface AuditLogEntry {
  id: string;
  actorId: string | null;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

const ACTION_OPTIONS = [
  "",
  "USER_SUSPENDED",
  "USER_UNSUSPENDED",
  "USER_ROLE_CHANGED",
  "USER_PASSWORD_RESET",
  "USER_SESSIONS_REVOKED",
  "USER_DELETED",
  "CONTENT_DELETED",
  "ADMIN_PASSWORD_CHANGED",
  "ADMIN_PROFILE_UPDATED",
  "TICKET_UPDATED",
  "TICKET_DELETED",
];

function formatMetadata(metadata: Record<string, unknown> | null): string {
  if (!metadata) return "—";
  const entries = Object.entries(metadata).filter(([, v]) => v !== undefined && v !== null);
  if (entries.length === 0) return "—";
  return entries.map(([k, v]) => `${k}: ${String(v)}`).join(" · ");
}

/** Formula-safe CSV cell escaping to prevent spreadsheet injection. */
function csvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
}

export function AuditLogViewer() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [actionFilter, setActionFilter] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      limit: "25",
    });
    if (actionFilter) params.set("action", actionFilter);

    fetch(`/api/admin/audit?${params.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Failed to load audit logs.");
        }
        return (await res.json()) as {
          logs: AuditLogEntry[];
          pagination: { total: number; totalPages: number };
        };
      })
      .then((data) => {
        if (!active) return;
        setLogs(data.logs);
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load audit log.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [actionFilter, page]);

  const exportCsv = () => {
    const header = ["timestamp", "actor_email", "action", "target_type", "target_id", "metadata"];
    const rows = logs.map((e) =>
      [
        e.createdAt,
        e.actorEmail,
        e.action,
        e.targetType,
        e.targetId ?? "",
        formatMetadata(e.metadata),
      ]
        .map(csvCell)
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `inundation-audit-page-${page}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-4">
        <p className="font-mono text-xs text-[#5C5A54]">
          IMMUTABLE ADMIN ACTION HISTORY · NO SECRETS STORED
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by action"
            value={actionFilter}
            onChange={(e) => {
              setLoading(true);
              setPage(1);
              setActionFilter(e.target.value);
            }}
            className="rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 font-mono text-xs text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
          >
            {ACTION_OPTIONS.map((opt) => (
              <option key={opt || "ALL"} value={opt}>
                {opt || "ALL ACTIONS"}
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={logs.length === 0}
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#1A1A18] bg-[#FAF8F4] px-3 py-2 font-mono text-xs text-[#1A1A18] hover:bg-[#1A1A18] hover:text-[#FAF8F4] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            <Download className="h-3.5 w-3.5" /> EXPORT CSV
          </button>
        </div>
      </div>

      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}
      {loading && <EditorialLoading label="LOADING AUDIT LOG" />}

      {!loading && (
        <div className="overflow-x-auto rounded-sm border border-[#1A1A18] bg-[#FAF8F4] shadow-[3px_3px_0px_#1A1A18]">
          <table className="w-full min-w-[780px] text-left">
            <thead className="border-b border-[#1A1A18] bg-[#F7F5F0]">
              <tr className="font-mono text-[10px] uppercase tracking-widest text-[#5C5A54]">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCD8CF]">
              {logs.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-10 text-center font-mono text-xs text-[#5C5A54]"
                  >
                    NO AUDIT EVENTS RECORDED YET.
                  </td>
                </tr>
              ) : (
                logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F7F5F0]/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-[#5C5A54]">
                      {new Date(entry.createdAt).toLocaleString("en-US")}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#1A1A18]">
                      {entry.actorEmail}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-[2px] border border-[#1A1A18] bg-[#F7F5F0] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#1A1A18]">
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#5C5A54]">
                      {entry.targetType}
                      {entry.targetId ? `:${entry.targetId}` : ""}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-[#5C5A54]">
                      {formatMetadata(entry.metadata)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex items-center justify-between font-mono text-xs text-[#5C5A54]">
        <span>
          {total} event(s) · Page {page} of {totalPages}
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
