"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { EditorialError } from "@/components/EditorialUI";

export interface AdminUserDetail {
  id: string;
  name: string | null;
  email: string;
  emailVerified: string | null;
  role: "USER" | "ADMIN";
  suspendedAt: string | null;
  hasPassword: boolean;
  providers: Array<{ provider: string; linkedAt: string }>;
  counts: {
    scans: number;
    tests: number;
    grades: number;
    schedule: number;
  };
  scanAnalyses: Array<{ id: string; subject: string; topicCount: number; createdAt: string }>;
  practiceTests: Array<{
    id: string;
    title: string;
    subject: string;
    difficulty: string;
    totalMarks: number;
    createdAt: string;
  }>;
  gradedAttempts: Array<{
    id: string;
    paperTitle: string;
    score: number;
    total: number;
    createdAt: string;
  }>;
  scheduleItems: Array<{
    id: string;
    title: string;
    category: string;
    startTime: string;
    endTime: string;
    priority: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

interface UserDetailPanelProps {
  initialUser: AdminUserDetail;
  isSelf: boolean;
}

type DetailTab = "scans" | "tests" | "grades" | "schedule";

export function UserDetailPanel({ initialUser, isSelf }: UserDetailPanelProps) {
  const router = useRouter();
  const [user, setUser] = useState<AdminUserDetail>(initialUser);
  const [activeTab, setActiveTab] = useState<DetailTab>("scans");
  const [reason, setReason] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const patchUser = async (payload: Record<string, unknown>, busyKey: string, okMsg: string) => {
    setBusy(busyKey);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        user?: { role: "USER" | "ADMIN"; suspendedAt: string | null };
        hasPassword?: boolean;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Update failed.");
      }
      setUser((prev) => ({
        ...prev,
        ...(data.user ? { role: data.user.role, suspendedAt: data.user.suspendedAt } : {}),
        ...(typeof data.hasPassword === "boolean" ? { hasPassword: data.hasPassword } : {}),
      }));
      setNotice(okMsg);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Request failed.");
      return false;
    } finally {
      setBusy(null);
    }
  };

  const handleToggleSuspend = async () => {
    if (user.suspendedAt) {
      await patchUser({ action: "unsuspend" }, "suspend", "Account restored to active status.");
    } else {
      const ok = await patchUser(
        { action: "suspend", reason: reason.trim() || undefined },
        "suspend",
        "Account suspended immediately."
      );
      if (ok) setReason("");
    }
  };

  const handleRoleToggle = async () => {
    const nextRole = user.role === "ADMIN" ? "USER" : "ADMIN";
    await patchUser(
      { action: "setRole", role: nextRole },
      "role",
      `Role updated to ${nextRole}.`
    );
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 10) {
      setError("Password must be at least 10 characters.");
      return;
    }
    const ok = await patchUser(
      { action: "resetPassword", newPassword },
      "password",
      "Password reset and saved in database."
    );
    if (ok) setNewPassword("");
  };

  const handleDeleteUser = async () => {
    if (confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()) {
      setError("Type the exact user email to confirm deletion.");
      return;
    }
    setBusy("delete");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/users/${user.id}`, { method: "DELETE" });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Could not delete user.");
      }
      router.push("/admin/users");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deletion failed.");
      setBusy(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/admin/users"
          className="font-mono text-xs text-[#5C5A54] underline underline-offset-4 hover:text-[#1A1A18]"
        >
          ← BACK TO USERS
        </Link>
        {isSelf && (
          <span className="rounded-[2px] border border-[#D94E2A] bg-[#FAF8F4] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D94E2A]">
            YOUR ACCOUNT (SELF-PROTECTION ACTIVE)
          </span>
        )}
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="space-y-5 rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-6 shadow-[3px_3px_0px_#1A1A18] lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DCD8CF] pb-4">
            <div>
              <h2 className="font-serif text-3xl text-[#1A1A18]">
                {user.name ?? "Unnamed User"}
              </h2>
              <p className="mt-1 font-mono text-xs text-[#5C5A54]">{user.email}</p>
              <p className="mt-1 font-mono text-[10px] text-[#5C5A54]">ID: {user.id}</p>
            </div>
            <div className="flex gap-2">
              <span
                className={`rounded-[2px] border px-2 py-1 font-mono text-[10px] font-semibold uppercase ${
                  user.role === "ADMIN"
                    ? "border-[#D94E2A] text-[#D94E2A]"
                    : "border-[#DCD8CF] text-[#5C5A54]"
                }`}
              >
                {user.role}
              </span>
              <span
                className={`rounded-[2px] border px-2 py-1 font-mono text-[10px] font-semibold uppercase ${
                  user.suspendedAt
                    ? "border-[#D94E2A] bg-[#D94E2A]/10 text-[#D94E2A]"
                    : "border-[#1A1A18] text-[#1A1A18]"
                }`}
              >
                {user.suspendedAt ? "SUSPENDED" : "ACTIVE"}
              </span>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
            <div>
              <dt className="font-mono text-[10px] uppercase text-[#5C5A54]">Scans</dt>
              <dd className="mt-1 font-serif text-2xl text-[#1A1A18]">{user.counts.scans}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-[#5C5A54]">Tests</dt>
              <dd className="mt-1 font-serif text-2xl text-[#1A1A18]">{user.counts.tests}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-[#5C5A54]">Grades</dt>
              <dd className="mt-1 font-serif text-2xl text-[#1A1A18]">{user.counts.grades}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-[#5C5A54]">Schedule</dt>
              <dd className="mt-1 font-serif text-2xl text-[#1A1A18]">{user.counts.schedule}</dd>
            </div>
          </dl>

          <div className="border-t border-dashed border-[#DCD8CF] pt-4 font-mono text-[11px] text-[#5C5A54]">
            <p>
              PASSWORD LOGIN: {user.hasPassword ? "ENABLED" : "NOT SET"} · LINKED OAUTH:{" "}
              {user.providers.length > 0
                ? user.providers.map((p) => p.provider.toUpperCase()).join(", ")
                : "NONE"}
            </p>
            <p className="mt-1">
              JOINED: {new Date(user.createdAt).toLocaleString("en-US")}
              {user.suspendedAt
                ? ` · SUSPENDED: ${new Date(user.suspendedAt).toLocaleString("en-US")}`
                : ""}
            </p>
          </div>
        </section>

        <section className="space-y-4 rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-6">
          <h3 className="border-b border-[#DCD8CF] pb-3 font-serif text-xl text-[#1A1A18]">
            Controls
          </h3>

          <div className="space-y-2">
            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
              Suspension
            </label>
            {!user.suspendedAt && !isSelf && (
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Optional reason for audit log"
                className="w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-1.5 text-xs text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
              />
            )}
            <button
              type="button"
              disabled={isSelf || busy === "suspend"}
              onClick={handleToggleSuspend}
              className="w-full rounded-[4px] border border-[#1A1A18] bg-[#F7F5F0] px-3 py-2 font-mono text-xs font-medium text-[#1A1A18] hover:bg-[#1A1A18] hover:text-[#FAF8F4] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              {busy === "suspend"
                ? "UPDATING..."
                : user.suspendedAt
                  ? "UNSUSPEND ACCOUNT"
                  : "SUSPEND ACCOUNT"}
            </button>
          </div>

          <div className="space-y-2 border-t border-dashed border-[#DCD8CF] pt-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
              Role Access
            </p>
            <button
              type="button"
              disabled={(isSelf && user.role === "ADMIN") || busy === "role"}
              onClick={handleRoleToggle}
              className="w-full rounded-[4px] border border-[#1A1A18] bg-[#FAF8F4] px-3 py-2 font-mono text-xs font-medium text-[#1A1A18] hover:bg-[#D94E2A] hover:border-[#D94E2A] hover:text-[#FAF8F4] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              {busy === "role"
                ? "UPDATING..."
                : user.role === "ADMIN"
                  ? "DEMOTE TO USER"
                  : "PROMOTE TO ADMIN"}
            </button>
          </div>

          <form
            onSubmit={handleResetPassword}
            className="space-y-2 border-t border-dashed border-[#DCD8CF] pt-4"
          >
            <label className="block font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
              Reset Password (DB scrypt hash)
            </label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={10}
              required
              placeholder="New password (min 10 chars)"
              className="w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-1.5 text-xs text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
            />
            <button
              type="submit"
              disabled={busy === "password"}
              className="w-full rounded-[4px] bg-[#1A1A18] px-3 py-2 font-mono text-xs font-medium text-[#FAF8F4] hover:bg-[#D94E2A] disabled:opacity-40 cursor-pointer"
            >
              {busy === "password" ? "SAVING..." : "SET NEW PASSWORD"}
            </button>
          </form>

          {!isSelf && (
            <div className="space-y-2 border-t border-dashed border-[#D94E2A]/60 pt-4">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D94E2A]">
                Danger Zone · Delete User
              </p>
              <input
                type="text"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder={`Type ${user.email}`}
                className="w-full rounded-[2px] border border-[#D94E2A]/60 bg-[#F7F5F0] px-3 py-1.5 text-xs text-[#1A1A18] focus:border-[#D94E2A] focus:outline-none"
              />
              <button
                type="button"
                disabled={
                  busy === "delete" ||
                  confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()
                }
                onClick={handleDeleteUser}
                className="w-full rounded-[4px] bg-[#D94E2A] px-3 py-2 font-mono text-xs font-medium text-[#FAF8F4] hover:bg-[#BF4120] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {busy === "delete" ? "DELETING..." : "PERMANENTLY DELETE"}
              </button>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-6">
        <div className="flex flex-wrap gap-2 border-b border-[#DCD8CF] pb-4">
          {(["scans", "tests", "grades", "schedule"] as DetailTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded-[4px] border px-3 py-1.5 font-mono text-xs uppercase cursor-pointer ${
                activeTab === tab
                  ? "border-[#1A1A18] bg-[#1A1A18] text-[#FAF8F4]"
                  : "border-[#DCD8CF] bg-[#F7F5F0] text-[#5C5A54] hover:border-[#1A1A18] hover:text-[#1A1A18]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="mt-4">
          {activeTab === "scans" &&
            (user.scanAnalyses.length === 0 ? (
              <p className="py-6 font-mono text-xs text-[#5C5A54]">No scan analyses yet.</p>
            ) : (
              <ul className="divide-y divide-[#DCD8CF]">
                {user.scanAnalyses.map((s) => (
                  <li key={s.id} className="flex items-center justify-between py-3 text-sm">
                    <span>
                      <strong className="font-medium text-[#1A1A18]">{s.subject}</strong>{" "}
                      <span className="font-mono text-xs text-[#5C5A54]">
                        · {s.topicCount} topic(s)
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-[#5C5A54]">
                      {new Date(s.createdAt).toLocaleDateString("en-US")}
                    </span>
                  </li>
                ))}
              </ul>
            ))}

          {activeTab === "tests" &&
            (user.practiceTests.length === 0 ? (
              <p className="py-6 font-mono text-xs text-[#5C5A54]">No practice tests yet.</p>
            ) : (
              <ul className="divide-y divide-[#DCD8CF]">
                {user.practiceTests.map((t) => (
                  <li key={t.id} className="flex items-center justify-between py-3 text-sm">
                    <span>
                      <strong className="font-medium text-[#1A1A18]">{t.title}</strong>{" "}
                      <span className="font-mono text-xs text-[#5C5A54]">
                        · {t.subject} · {t.difficulty} · {t.totalMarks}m
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-[#5C5A54]">
                      {new Date(t.createdAt).toLocaleDateString("en-US")}
                    </span>
                  </li>
                ))}
              </ul>
            ))}

          {activeTab === "grades" &&
            (user.gradedAttempts.length === 0 ? (
              <p className="py-6 font-mono text-xs text-[#5C5A54]">No graded attempts yet.</p>
            ) : (
              <ul className="divide-y divide-[#DCD8CF]">
                {user.gradedAttempts.map((g) => (
                  <li key={g.id} className="flex items-center justify-between py-3 text-sm">
                    <span>
                      <strong className="font-medium text-[#1A1A18]">{g.paperTitle}</strong>{" "}
                      <span className="font-mono text-xs text-[#D94E2A]">
                        · {g.score}/{g.total}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-[#5C5A54]">
                      {new Date(g.createdAt).toLocaleDateString("en-US")}
                    </span>
                  </li>
                ))}
              </ul>
            ))}

          {activeTab === "schedule" &&
            (user.scheduleItems.length === 0 ? (
              <p className="py-6 font-mono text-xs text-[#5C5A54]">No schedule items yet.</p>
            ) : (
              <ul className="divide-y divide-[#DCD8CF]">
                {user.scheduleItems.map((item) => (
                  <li key={item.id} className="flex items-center justify-between py-3 text-sm">
                    <span>
                      <span className="font-mono text-xs text-[#5C5A54]">
                        {item.startTime}–{item.endTime}
                      </span>{" "}
                      <strong className="ml-2 font-medium text-[#1A1A18]">{item.title}</strong>
                    </span>
                    <span className="rounded-[2px] border border-[#DCD8CF] px-1.5 py-0.5 font-mono text-[10px] text-[#5C5A54]">
                      {item.category}
                    </span>
                  </li>
                ))}
              </ul>
            ))}
        </div>
      </section>
    </div>
  );
}
