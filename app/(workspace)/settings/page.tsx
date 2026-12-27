"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { EditorialError, EditorialLoading, PageHeader } from "@/components/EditorialUI";

interface AccountInfo {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  hasPassword: boolean;
  providers: string[];
  emailVerified: string | null;
  lastSignInAt: string | null;
  createdAt: string;
  counts: {
    scans: number;
    tests: number;
    grades: number;
    schedule: number;
  };
}

export default function AccountSettingsPage() {
  const router = useRouter();
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [deleteEmail, setDeleteEmail] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/account", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Could not load your account settings.");
        }
        return (await res.json()) as { account: AccountInfo };
      })
      .then((data) => {
        if (!active) return;
        setAccount(data.account);
        setName(data.account.name);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load account.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError("Display name must be at least 2 characters.");
      return;
    }
    setBusy("name");
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "updateProfile", name: trimmed }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not update name.");
      setAccount((prev) => (prev ? { ...prev, name: trimmed } : prev));
      setNotice("Display name updated.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed.");
    } finally {
      setBusy(null);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (newPassword.length < 10) {
      setError("Password must be at least 10 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New password and confirmation do not match.");
      return;
    }
    setBusy("password");
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "changePassword",
          currentPassword: account?.hasPassword ? currentPassword : undefined,
          newPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        requiresReauth?: boolean;
      };
      if (!res.ok) throw new Error(data.error ?? "Could not update password.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setNotice("Password saved and all active sessions revoked. Redirecting to sign in...");
      if (data.requiresReauth) {
        redirectTimerRef.current = setTimeout(() => {
          router.push("/signin?callbackUrl=/settings");
          router.refresh();
        }, 1200);
        return;
      }
      setBusy(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Password update failed.");
      setBusy(null);
    }
  };

  const handleRevokeAll = async () => {
    setBusy("revoke");
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revokeSessions" }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Could not sign out devices.");
      }
      setNotice("All active sessions revoked. Redirecting to sign in...");
      redirectTimerRef.current = setTimeout(() => {
        router.push("/signin");
        router.refresh();
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to revoke sessions.");
      setBusy(null);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!account) return;
    setError(null);
    setNotice(null);
    setBusy("delete");
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmEmail: deleteEmail.trim(),
          password: account.hasPassword ? deletePassword : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not delete account.");
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Account deletion failed.");
      setBusy(null);
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-6 py-12 sm:py-16 lg:px-8">
      <PageHeader
        indexLabel="06 / ACCOUNT"
        title="Account & privacy."
        subtitle="Update your profile, manage sign-in credentials, export a full JSON copy of your study data, or delete your account."
      />

      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}
      {notice && (
        <div
          role="status"
          className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] px-4 py-3 font-mono text-xs text-[#1A1A18]"
        >
          ✓ {notice}
        </div>
      )}
      {loading && <EditorialLoading label="LOADING ACCOUNT SETTINGS" />}

      {!loading && account && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="space-y-5 rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-6 shadow-[3px_3px_0px_#1A1A18]">
              <div className="border-b border-[#DCD8CF] pb-4">
                <h2 className="font-serif text-2xl text-[#1A1A18]">Profile</h2>
                <p className="mt-1 font-mono text-[11px] text-[#5C5A54]">
                  {account.email} · ROLE: {account.role}
                </p>
              </div>

              <form onSubmit={handleSaveName} className="space-y-4">
                <label className="block">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                    DISPLAY NAME
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy === "name"}
                  className="rounded-[4px] bg-[#1A1A18] px-4 py-2 font-mono text-xs font-medium text-[#FAF8F4] hover:bg-[#D94E2A] disabled:opacity-50 cursor-pointer"
                >
                  {busy === "name" ? "SAVING..." : "SAVE NAME"}
                </button>
              </form>

              <div className="space-y-1 border-t border-dashed border-[#DCD8CF] pt-4 font-mono text-[11px] text-[#5C5A54]">
                <p>
                  SAVED DATA: {account.counts.scans} scans · {account.counts.tests} tests ·{" "}
                  {account.counts.grades} grades · {account.counts.schedule} schedule blocks
                </p>
                <p>
                  SIGN-IN METHODS:{" "}
                  {[
                    ...(account.hasPassword ? ["EMAIL"] : []),
                    ...account.providers.map((p) => p.toUpperCase()),
                  ].join(", ") || "NONE"}
                </p>
                <p>JOINED: {new Date(account.createdAt).toLocaleDateString("en-US")}</p>
              </div>
            </section>

            <section className="space-y-5 rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-6 shadow-[3px_3px_0px_#1A1A18]">
              <div className="border-b border-[#DCD8CF] pb-4">
                <h2 className="font-serif text-2xl text-[#1A1A18]">
                  {account.hasPassword ? "Change Password" : "Set Email Password"}
                </h2>
                <p className="mt-1 font-mono text-[11px] text-[#5C5A54]">
                  {account.hasPassword
                    ? "Minimum 10 characters · Signs out all devices on update"
                    : "Add an optional password so you can also sign in with email"}
                </p>
              </div>

              <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                {account.hasPassword && (
                  <label className="block">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                      CURRENT PASSWORD
                    </span>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="mt-1 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
                    />
                  </label>
                )}

                <label className="block">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                    NEW PASSWORD
                  </span>
                  <input
                    type="password"
                    required
                    minLength={10}
                    maxLength={128}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="mt-1 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                    CONFIRM PASSWORD
                  </span>
                  <input
                    type="password"
                    required
                    minLength={10}
                    maxLength={128}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="mt-1 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={busy === "password"}
                  className="rounded-[4px] bg-[#D94E2A] px-4 py-2 font-mono text-xs font-medium text-[#FAF8F4] hover:bg-[#BF4120] disabled:opacity-50 cursor-pointer"
                >
                  {busy === "password"
                    ? "SAVING..."
                    : account.hasPassword
                      ? "UPDATE PASSWORD"
                      : "SET PASSWORD"}
                </button>
              </form>
            </section>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="space-y-4 rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-6">
              <h2 className="border-b border-[#DCD8CF] pb-3 font-serif text-2xl text-[#1A1A18]">
                Data &amp; Sessions
              </h2>
              <p className="text-sm text-[#5C5A54]">
                Download a complete JSON backup of your scans, practice tests, grading
                reports, schedule items, and bug reports.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="/api/account/export"
                  download
                  className="inline-flex items-center gap-2 rounded-[4px] border border-[#1A1A18] bg-[#F7F5F0] px-4 py-2 font-mono text-xs font-medium text-[#1A1A18] hover:bg-[#1A1A18] hover:text-[#FAF8F4]"
                >
                  <Download className="h-3.5 w-3.5" /> EXPORT MY DATA (JSON)
                </a>
                <button
                  type="button"
                  disabled={busy === "revoke"}
                  onClick={handleRevokeAll}
                  className="rounded-[4px] border border-[#DCD8CF] bg-[#FAF8F4] px-4 py-2 font-mono text-xs font-medium text-[#5C5A54] hover:border-[#1A1A18] hover:text-[#1A1A18] disabled:opacity-50 cursor-pointer"
                >
                  {busy === "revoke" ? "SIGNING OUT..." : "SIGN OUT ALL DEVICES"}
                </button>
              </div>
            </section>

            <section className="space-y-4 rounded-sm border border-[#D94E2A] bg-[#FAF8F4] p-6">
              <h2 className="border-b border-[#DCD8CF] pb-3 font-serif text-2xl text-[#D94E2A]">
                Delete Account
              </h2>
              <p className="text-xs leading-relaxed text-[#5C5A54]">
                Permanently removes your account and all associated scans, tests, graded
                attempts, and schedule items. This cannot be undone.
              </p>
              <form onSubmit={handleDeleteAccount} className="space-y-3">
                <input
                  type="email"
                  required
                  value={deleteEmail}
                  onChange={(e) => setDeleteEmail(e.target.value)}
                  placeholder={`Type ${account.email} to confirm`}
                  className="w-full rounded-[2px] border border-[#D94E2A]/60 bg-[#F7F5F0] px-3 py-2 text-xs text-[#1A1A18] focus:border-[#D94E2A] focus:outline-none"
                />
                {account.hasPassword && (
                  <input
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full rounded-[2px] border border-[#D94E2A]/60 bg-[#F7F5F0] px-3 py-2 text-xs text-[#1A1A18] focus:border-[#D94E2A] focus:outline-none"
                  />
                )}
                <button
                  type="submit"
                  disabled={
                    busy === "delete" ||
                    deleteEmail.trim().toLowerCase() !== account.email.toLowerCase()
                  }
                  className="rounded-[4px] bg-[#D94E2A] px-4 py-2 font-mono text-xs font-medium text-[#FAF8F4] hover:bg-[#BF4120] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  {busy === "delete" ? "DELETING..." : "DELETE MY ACCOUNT"}
                </button>
              </form>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
