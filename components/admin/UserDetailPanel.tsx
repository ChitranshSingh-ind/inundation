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
  lastSignInAt: string | null;
  role: "USER" | "ADMIN";
  quotaExempt: boolean;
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
  const [confirmRoleAction, setConfirmRoleAction] = useState(false);
  const [confirmSuspendAction, setConfirmSuspendAction] = useState(false);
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
        user?: { role: "USER" | "ADMIN"; quotaExempt?: boolean; suspendedAt: string | null };
        hasPassword?: boolean;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Update failed.");
      }
      setUser((prev) => ({
        ...prev,
        ...(data.user
          ? {
              role: data.user.role,
              suspendedAt: data.user.suspendedAt,
              ...(typeof data.user.quotaExempt === "boolean"
                ? { quotaExempt: data.user.quotaExempt }
                : {}),
            }
          : {}),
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

  const handleDeleteContent = async (
    type: "scan" | "test" | "grade" | "schedule",
    id: string
  ) => {
    setBusy(`del-${id}`);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/activity/${type}/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Could not delete item.");
      }
      setUser((prev) => ({
        ...prev,
        counts: {
          scans: type === "scan" ? Math.max(0, prev.counts.scans - 1) : prev.counts.scans,
          tests: type === "test" ? Math.max(0, prev.counts.tests - 1) : prev.counts.tests,
          grades: type === "grade" ? Math.max(0, prev.counts.grades - 1) : prev.counts.grades,
          schedule:
            type === "schedule" ? Math.max(0, prev.counts.schedule - 1) : prev.counts.schedule,
        },
        scanAnalyses:
          type === "scan" ? prev.scanAnalyses.filter((s) => s.id !== id) : prev.scanAnalyses,
        practiceTests:
          type === "test" ? prev.practiceTests.filter((t) => t.id !== id) : prev.practiceTests,
        gradedAttempts:
          type === "grade"
            ? prev.gradedAttempts.filter((g) => g.id !== id)
            : prev.gradedAttempts,
        scheduleItems:
          type === "schedule"
            ? prev.scheduleItems.filter((item) => item.id !== id)
            : prev.scheduleItems,
      }));
      setNotice("Record removed and logged to audit history.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setBusy(null);
    }
  };

  const handleToggleSuspend = async () => {
    if (user.suspendedAt) {
      await patchUser({ action: "unsuspend" }, "suspend", "Account restored to active status.");
      setConfirmSuspendAction(false);
    } else if (!confirmSuspendAction) {
      setConfirmSuspendAction(true);
    } else {
      const ok = await patchUser(
        { action: "suspend", reason: reason.trim() || undefined },
        "suspend",
        "Account suspended and active sessions revoked."
      );
      if (ok) {
        setReason("");
        setConfirmSuspendAction(false);
      }
    }
  };

  const handleRoleToggle = async () => {
    if (!confirmRoleAction) {
      setConfirmRoleAction(true);
      return;
    }
    const nextRole = user.role === "ADMIN" ? "USER" : "ADMIN";
    const ok = await patchUser(
      { action: "setRole", role: nextRole },
      "role",
      `Role updated to ${nextRole} and active sessions revoked.`
    );
    if (ok) setConfirmRoleAction(false);
  };

  const handleRevokeSessions = async () => {
    await patchUser(
      { action: "revokeSessions" },
      "revoke",
      "All active sessions for this user have been revoked."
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
      "Password reset (async scrypt hash) and active sessions revoked."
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
          className="font-mono text-xs text-ink-muted underline underline-offset-4 hover:text-ink"
        >
          ← BACK TO USERS
        </Link>
        {isSelf && (
          <span className="rounded-[2px] border border-accent bg-surface px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
            YOUR ACCOUNT (SELF-PROTECTION ACTIVE)
          </span>
        )}
      </div>

      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}

      {notice && (
        <div
          role="status"
          className="rounded-sm border border-ink bg-surface px-4 py-3 font-mono text-xs text-ink"
        >
          ✓ {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="space-y-5 rounded-sm border border-ink bg-surface p-6 shadow-[3px_3px_0px_var(--shadow-ink)] lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-rule pb-4">
            <div>
              <h2 className="font-serif text-3xl text-ink">
                {user.name ?? "Unnamed User"}
              </h2>
              <p className="mt-1 font-mono text-xs text-ink-muted">{user.email}</p>
              <p className="mt-1 font-mono text-[10px] text-ink-muted">ID: {user.id}</p>
            </div>
            <div className="flex gap-2">
              <span
                className={`rounded-[2px] border px-2 py-1 font-mono text-[10px] font-semibold uppercase ${
                  user.role === "ADMIN"
                    ? "border-accent text-accent"
                    : "border-rule text-ink-muted"
                }`}
              >
                {user.role}
              </span>
              <span
                className={`rounded-[2px] border px-2 py-1 font-mono text-[10px] font-semibold uppercase ${
                  user.suspendedAt
                    ? "border-accent bg-accent/10 text-accent"
                    : "border-ink text-ink"
                }`}
              >
                {user.suspendedAt ? "SUSPENDED" : "ACTIVE"}
              </span>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
            <div>
              <dt className="font-mono text-[10px] uppercase text-ink-muted">Scans</dt>
              <dd className="mt-1 font-serif text-2xl text-ink">{user.counts.scans}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-ink-muted">Tests</dt>
              <dd className="mt-1 font-serif text-2xl text-ink">{user.counts.tests}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-ink-muted">Grades</dt>
              <dd className="mt-1 font-serif text-2xl text-ink">{user.counts.grades}</dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] uppercase text-ink-muted">Schedule</dt>
              <dd className="mt-1 font-serif text-2xl text-ink">{user.counts.schedule}</dd>
            </div>
          </dl>

          <div className="space-y-1 border-t border-dashed border-rule pt-4 font-mono text-[11px] text-ink-muted">
            <p>
              PASSWORD LOGIN: {user.hasPassword ? "ENABLED" : "NOT SET"} · EMAIL VERIFIED:{" "}
              {user.emailVerified ? "YES" : "NO"} · OAUTH:{" "}
              {user.providers.length > 0
                ? user.providers.map((p) => p.provider.toUpperCase()).join(", ")
                : "NONE"}
            </p>
            <p>
              JOINED: {new Date(user.createdAt).toLocaleString("en-US")} · LAST SIGN-IN:{" "}
              {user.lastSignInAt
                ? new Date(user.lastSignInAt).toLocaleString("en-US")
                : "NOT RECORDED"}
            </p>
            {user.suspendedAt && (
              <p className="text-accent">
                SUSPENDED AT: {new Date(user.suspendedAt).toLocaleString("en-US")}
              </p>
            )}
          </div>
        </section>

        <section className="space-y-4 rounded-sm border border-rule bg-surface p-6">
          <h3 className="border-b border-rule pb-3 font-serif text-xl text-ink">
            Controls
          </h3>

          <div className="space-y-2">
            <label className="block font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Suspension
            </label>
            {!user.suspendedAt && !isSelf && (
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Optional reason for audit log"
                className="w-full rounded-[2px] border border-rule bg-paper px-3 py-1.5 text-xs text-ink focus:border-ink focus:outline-none"
              />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                disabled={isSelf || busy === "suspend"}
                onClick={handleToggleSuspend}
                className="flex-1 rounded-[4px] border border-ink bg-paper px-3 py-2 font-mono text-xs font-medium text-ink hover:bg-ink hover:text-paper disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {busy === "suspend"
                  ? "UPDATING..."
                  : user.suspendedAt
                    ? "UNSUSPEND ACCOUNT"
                    : confirmSuspendAction
                      ? "CONFIRM SUSPEND"
                      : "SUSPEND ACCOUNT"}
              </button>
              {confirmSuspendAction && (
                <button
                  type="button"
                  onClick={() => setConfirmSuspendAction(false)}
                  className="rounded-[4px] border border-rule px-2.5 py-2 font-mono text-[11px] text-ink-muted hover:text-ink cursor-pointer"
                >
                  CANCEL
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2 border-t border-dashed border-rule pt-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Role Access
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={(isSelf && user.role === "ADMIN") || busy === "role"}
                onClick={handleRoleToggle}
                className="flex-1 rounded-[4px] border border-ink bg-surface px-3 py-2 font-mono text-xs font-medium text-ink hover:bg-accent-btn hover:border-accent-btn hover:text-accent-btn-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {busy === "role"
                  ? "UPDATING..."
                  : confirmRoleAction
                    ? `CONFIRM ${user.role === "ADMIN" ? "DEMOTE" : "PROMOTE"}`
                    : user.role === "ADMIN"
                      ? "DEMOTE TO USER"
                      : "PROMOTE TO ADMIN"}
              </button>
              {confirmRoleAction && (
                <button
                  type="button"
                  onClick={() => setConfirmRoleAction(false)}
                  className="rounded-[4px] border border-rule px-2.5 py-2 font-mono text-[11px] text-ink-muted hover:text-ink cursor-pointer"
                >
                  CANCEL
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2 border-t border-dashed border-rule pt-4">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Daily AI Quota
              </p>
              <span
                className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                  user.role === "ADMIN" || user.quotaExempt
                    ? "border-forest/50 text-forest"
                    : "border-rule text-ink-muted"
                }`}
              >
                {user.role === "ADMIN"
                  ? "ADMIN · UNLIMITED"
                  : user.quotaExempt
                    ? "EXEMPT · UNLIMITED"
                    : "DAILY CAP ACTIVE"}
              </span>
            </div>
            <button
              type="button"
              disabled={user.role === "ADMIN" || busy === "quota"}
              onClick={() =>
                patchUser(
                  { action: "setQuotaExempt", quotaExempt: !user.quotaExempt },
                  "quota",
                  !user.quotaExempt
                    ? "Unlimited daily AI quota enabled for this account."
                    : "Standard daily AI quota restored for this account."
                )
              }
              className="w-full rounded-[4px] border border-ink bg-paper px-3 py-2 font-mono text-xs font-medium text-ink hover:bg-ink hover:text-paper disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              {busy === "quota"
                ? "UPDATING..."
                : user.role === "ADMIN"
                  ? "ADMINS ARE ALWAYS UNLIMITED"
                  : user.quotaExempt
                    ? "RESTORE DAILY CAP"
                    : "ENABLE UNLIMITED QUOTA"}
            </button>
          </div>

          <div className="space-y-2 border-t border-dashed border-rule pt-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Active Sessions
            </p>
            <button
              type="button"
              disabled={busy === "revoke"}
              onClick={handleRevokeSessions}
              className="w-full rounded-[4px] border border-rule bg-paper px-3 py-2 font-mono text-xs font-medium text-ink hover:border-ink disabled:opacity-40 cursor-pointer"
            >
              {busy === "revoke" ? "REVOKING..." : "FORCE SIGN OUT ALL SESSIONS"}
            </button>
          </div>

          <div className="space-y-2 border-t border-dashed border-rule pt-4">
            <p className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Reset Password (DB scrypt hash)
            </p>
            {isSelf ? (
              <p className="text-xs leading-relaxed text-ink-muted">
                Use{" "}
                <Link
                  href="/admin/settings"
                  className="text-ink underline underline-offset-4 hover:text-accent"
                >
                  Admin Settings
                </Link>{" "}
                to rotate your own password with current-password verification.
              </p>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-2">
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  minLength={10}
                  required
                  placeholder="New password (min 10 chars)"
                  className="w-full rounded-[2px] border border-rule bg-paper px-3 py-1.5 text-xs text-ink focus:border-ink focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy === "password"}
                  className="w-full rounded-[4px] bg-ink px-3 py-2 font-mono text-xs font-medium text-paper hover:bg-accent-btn hover:text-accent-btn-ink disabled:opacity-40 cursor-pointer"
                >
                  {busy === "password" ? "SAVING..." : "SET NEW PASSWORD"}
                </button>
              </form>
            )}
          </div>

          {!isSelf && (
            <div className="space-y-2 border-t border-dashed border-accent/60 pt-4">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-accent">
                Danger Zone · Delete User
              </p>
              <input
                type="text"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder={`Type ${user.email}`}
                className="w-full rounded-[2px] border border-accent/60 bg-paper px-3 py-1.5 text-xs text-ink focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                disabled={
                  busy === "delete" ||
                  confirmEmail.trim().toLowerCase() !== user.email.toLowerCase()
                }
                onClick={handleDeleteUser}
                className="w-full rounded-[4px] bg-accent-btn px-3 py-2 font-mono text-xs font-medium text-accent-btn-ink hover:bg-accent-btn-hover disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                {busy === "delete" ? "DELETING..." : "PERMANENTLY DELETE"}
              </button>
            </div>
          )}
        </section>
      </div>

      <section className="rounded-sm border border-rule bg-surface p-6">
        <div className="flex flex-wrap gap-2 border-b border-rule pb-4">
          {(["scans", "tests", "grades", "schedule"] as DetailTab[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              className={`rounded-[4px] border px-3 py-1.5 font-mono text-xs uppercase cursor-pointer ${
                activeTab === tab
                  ? "border-ink bg-ink text-paper"
                  : "border-rule bg-paper text-ink-muted hover:border-ink hover:text-ink"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="mt-4">
          {activeTab === "scans" &&
            (user.scanAnalyses.length === 0 ? (
              <p className="py-6 font-mono text-xs text-ink-muted">No scan analyses yet.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {user.scanAnalyses.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <span>
                      <strong className="font-medium text-ink">{s.subject}</strong>{" "}
                      <span className="font-mono text-xs text-ink-muted">
                        · {s.topicCount} topic(s) ·{" "}
                        {new Date(s.createdAt).toLocaleDateString("en-US")}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={busy === `del-${s.id}`}
                      onClick={() => handleDeleteContent("scan", s.id)}
                      className="font-mono text-[11px] text-accent hover:underline disabled:opacity-40 cursor-pointer"
                    >
                      DELETE
                    </button>
                  </li>
                ))}
              </ul>
            ))}

          {activeTab === "tests" &&
            (user.practiceTests.length === 0 ? (
              <p className="py-6 font-mono text-xs text-ink-muted">No practice tests yet.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {user.practiceTests.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <span>
                      <strong className="font-medium text-ink">{t.title}</strong>{" "}
                      <span className="font-mono text-xs text-ink-muted">
                        · {t.subject} · {t.difficulty} · {t.totalMarks}m
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={busy === `del-${t.id}`}
                      onClick={() => handleDeleteContent("test", t.id)}
                      className="font-mono text-[11px] text-accent hover:underline disabled:opacity-40 cursor-pointer"
                    >
                      DELETE
                    </button>
                  </li>
                ))}
              </ul>
            ))}

          {activeTab === "grades" &&
            (user.gradedAttempts.length === 0 ? (
              <p className="py-6 font-mono text-xs text-ink-muted">No graded attempts yet.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {user.gradedAttempts.map((g) => (
                  <li key={g.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                    <span>
                      <strong className="font-medium text-ink">{g.paperTitle}</strong>{" "}
                      <span className="font-mono text-xs text-accent">
                        · {g.score}/{g.total}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={busy === `del-${g.id}`}
                      onClick={() => handleDeleteContent("grade", g.id)}
                      className="font-mono text-[11px] text-accent hover:underline disabled:opacity-40 cursor-pointer"
                    >
                      DELETE
                    </button>
                  </li>
                ))}
              </ul>
            ))}

          {activeTab === "schedule" &&
            (user.scheduleItems.length === 0 ? (
              <p className="py-6 font-mono text-xs text-ink-muted">No schedule items yet.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {user.scheduleItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3 text-sm"
                  >
                    <span>
                      <span className="font-mono text-xs text-ink-muted">
                        {item.startTime}–{item.endTime}
                      </span>{" "}
                      <strong className="ml-2 font-medium text-ink">{item.title}</strong>
                      <span className="ml-2 rounded-[2px] border border-rule px-1.5 py-0.5 font-mono text-[10px] text-ink-muted">
                        {item.category}
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={busy === `del-${item.id}`}
                      onClick={() => handleDeleteContent("schedule", item.id)}
                      className="font-mono text-[11px] text-accent hover:underline disabled:opacity-40 cursor-pointer"
                    >
                      DELETE
                    </button>
                  </li>
                ))}
              </ul>
            ))}
        </div>
      </section>
    </div>
  );
}
