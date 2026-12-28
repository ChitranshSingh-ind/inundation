"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { EditorialError } from "@/components/EditorialUI";

interface AdminSettingsFormProps {
  adminId: string;
  adminEmail: string;
  initialName: string;
  hasPassword: boolean;
}

export function AdminSettingsForm({
  adminId,
  adminEmail,
  initialName,
  hasPassword,
}: AdminSettingsFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Display name cannot be empty.");
      return;
    }
    setSavingProfile(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "updateProfile", name: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to update profile.");
      }
      setName(trimmed);
      setNotice("Display name updated.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (newPassword.length < 10) {
      setError("New password must be at least 10 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }

    setSavingPassword(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "changePassword",
          currentPassword,
          newPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        requiresReauth?: boolean;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Failed to rotate password.");
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice(
        "Password rotated and all existing sessions revoked. Redirecting to sign in..."
      );
      if (data.requiresReauth) {
        setTimeout(() => {
          router.push("/signin?callbackUrl=/admin");
          router.refresh();
        }, 1200);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rotate password.");
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}
      {notice && (
        <div
          role="status"
          className="rounded-sm border border-ink bg-surface px-4 py-3 font-mono text-xs text-ink"
        >
          ✓ {notice}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-5 rounded-sm border border-ink bg-surface p-6 shadow-[3px_3px_0px_var(--shadow-ink)]">
          <div className="border-b border-rule pb-4">
            <h2 className="font-serif text-2xl text-ink">Admin Identity</h2>
            <p className="mt-1 font-mono text-[11px] text-ink-muted">
              Stored in database · ID: {adminId}
            </p>
          </div>

          <div>
            <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
              Email (read-only in v1)
            </span>
            <p className="mt-1.5 rounded-[2px] border border-rule bg-paper px-3 py-2 font-mono text-xs text-ink-muted">
              {adminEmail}
            </p>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <label className="block">
              <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                Display Name
              </span>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={savingProfile}
              className="rounded-[4px] bg-ink px-4 py-2 font-mono text-xs font-medium text-paper hover:bg-accent-btn hover:text-accent-btn-ink disabled:opacity-50 cursor-pointer"
            >
              {savingProfile ? "SAVING..." : "SAVE NAME"}
            </button>
          </form>
        </section>

        <section className="space-y-5 rounded-sm border border-ink bg-surface p-6 shadow-[3px_3px_0px_var(--shadow-ink)]">
          <div className="border-b border-rule pb-4">
            <h2 className="font-serif text-2xl text-ink">Rotate Password</h2>
            <p className="mt-1 font-mono text-[11px] text-ink-muted">
              Verified with current hash · Revokes active sessions on change
            </p>
          </div>

          {!hasPassword ? (
            <p className="rounded-[2px] border border-rule bg-paper p-4 text-sm text-ink-muted">
              This admin account signs in via OAuth and does not have a local password set.
              Provision a password via CLI or another admin if you want email/password login.
            </p>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Current Password
                </span>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  New Password
                </span>
                <input
                  type="password"
                  required
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-wider text-ink-muted">
                  Confirm New Password
                </span>
                <input
                  type="password"
                  required
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={savingPassword}
                className="rounded-[4px] bg-accent-btn px-4 py-2 font-mono text-xs font-medium text-accent-btn-ink hover:bg-accent-btn-hover disabled:opacity-50 cursor-pointer"
              >
                {savingPassword ? "ROTATING..." : "UPDATE PASSWORD"}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
