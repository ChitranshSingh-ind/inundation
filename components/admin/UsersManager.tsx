"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { EditorialError, EditorialLoading } from "@/components/EditorialUI";

interface AdminUserRow {
  id: string;
  name: string | null;
  email: string;
  role: "USER" | "ADMIN";
  suspendedAt: string | null;
  lastSignInAt: string | null;
  hasPassword: boolean;
  providers: string[];
  counts: {
    scans: number;
    tests: number;
    grades: number;
    schedule: number;
  };
  createdAt: string;
}

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

function authMethodLabel(user: AdminUserRow) {
  const hasGoogle = user.providers.includes("google");
  if (hasGoogle && user.hasPassword) return "BOTH";
  if (hasGoogle) return "GOOGLE";
  if (user.hasPassword) return "EMAIL";
  return user.providers.length > 0 ? user.providers[0].toUpperCase() : "NONE";
}

export function UsersManager() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });
  const [queryInput, setQueryInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"ALL" | "USER" | "ADMIN">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED">("ALL");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      page: String(page),
      limit: "20",
      role: roleFilter,
      status: statusFilter,
    });
    if (searchQuery) params.set("q", searchQuery);

    fetch(`/api/admin/users?${params.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Could not load users.");
        }
        return (await res.json()) as {
          users: AdminUserRow[];
          pagination: Pagination;
        };
      })
      .then((data) => {
        if (!active) return;
        setUsers(data.users);
        setPagination(data.pagination);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load users.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [page, roleFilter, searchQuery, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setPage(1);
    setSearchQuery(queryInput.trim());
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-4 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#5C5A54]" />
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] py-2 pr-3 pl-9 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-[4px] bg-[#1A1A18] px-4 py-2 font-mono text-xs font-medium text-[#FAF8F4] transition-colors duration-150 hover:bg-[#D94E2A] cursor-pointer"
          >
            SEARCH
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setLoading(true);
              setPage(1);
              setRoleFilter(e.target.value as "ALL" | "USER" | "ADMIN");
            }}
            className="rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 font-mono text-xs text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
          >
            <option value="ALL">ALL ROLES</option>
            <option value="USER">USER</option>
            <option value="ADMIN">ADMIN</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setLoading(true);
              setPage(1);
              setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "SUSPENDED");
            }}
            className="rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 font-mono text-xs text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
          >
            <option value="ALL">ALL STATUSES</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
          </select>
        </div>
      </div>

      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}
      {loading && <EditorialLoading label="LOADING USER LEDGER" />}

      {!loading && (
        <div className="overflow-x-auto rounded-sm border border-[#1A1A18] bg-[#FAF8F4] shadow-[3px_3px_0px_#1A1A18]">
          <table className="w-full min-w-[840px] text-left">
            <thead className="border-b border-[#1A1A18] bg-[#F7F5F0]">
              <tr className="font-mono text-[10px] uppercase tracking-widest text-[#5C5A54]">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Auth</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">S / T / G / Sch</th>
                <th className="px-4 py-3">Last Sign-In</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCD8CF] text-sm">
              {users.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center font-mono text-xs text-[#5C5A54]"
                  >
                    NO MATCHING USERS FOUND.
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr
                    key={user.id}
                    className="transition-colors duration-100 hover:bg-[#F7F5F0]/70"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-[#1A1A18]">
                        {user.name ?? "Unnamed User"}
                      </p>
                      <p className="font-mono text-[11px] text-[#5C5A54]">{user.email}</p>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-[#5C5A54]">
                      {authMethodLabel(user)}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          user.role === "ADMIN"
                            ? "border-[#D94E2A] text-[#D94E2A]"
                            : "border-[#DCD8CF] text-[#5C5A54]"
                        }`}
                      >
                        {user.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          user.suspendedAt
                            ? "border-[#D94E2A] bg-[#D94E2A]/10 text-[#D94E2A]"
                            : "border-[#1A1A18] text-[#1A1A18]"
                        }`}
                      >
                        {user.suspendedAt ? "SUSPENDED" : "ACTIVE"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-[#1A1A18]">
                      {user.counts.scans} / {user.counts.tests} / {user.counts.grades} /{" "}
                      {user.counts.schedule}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-[#5C5A54]">
                      {user.lastSignInAt
                        ? new Date(user.lastSignInAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[11px] text-[#5C5A54]">
                      {new Date(user.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/admin/users/${user.id}`}
                        className="font-mono text-xs font-medium text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A]"
                      >
                        INSPECT →
                      </Link>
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
          {pagination.total} user(s) · Page {pagination.page} of {pagination.totalPages}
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
            disabled={page >= pagination.totalPages}
            onClick={() => {
              setLoading(true);
              setPage((p) => Math.min(pagination.totalPages, p + 1));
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
