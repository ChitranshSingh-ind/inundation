"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download } from "lucide-react";
import { EditorialError, EditorialLoading, PageHeader } from "@/components/EditorialUI";
import type { DailyQuotaStatus } from "@/lib/daily-quota";
import type { StudentProfileDTO } from "@/lib/student-memory";

interface AccountInfo {
  id: string;
  name: string;
  email: string;
  role: "USER" | "ADMIN";
  quotaExempt?: boolean;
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
  const [studyProfile, setStudyProfile] = useState<StudentProfileDTO | null>(null);
  const [quota, setQuota] = useState<DailyQuotaStatus | null>(null);
  const [gradeLevel, setGradeLevel] = useState("");
  const [curriculum, setCurriculum] = useState("");
  const [targetExam, setTargetExam] = useState("");
  const [studyGoal, setStudyGoal] = useState("");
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
        return (await res.json()) as {
          account: AccountInfo;
          studentProfile?: StudentProfileDTO | null;
          quota?: DailyQuotaStatus | null;
        };
      })
      .then((data) => {
        if (!active) return;
        setAccount(data.account);
        setName(data.account.name);
        if (data.studentProfile) {
          setStudyProfile(data.studentProfile);
          setGradeLevel(data.studentProfile.gradeLevel);
          setCurriculum(data.studentProfile.curriculum);
          setTargetExam(data.studentProfile.targetExam);
          setStudyGoal(data.studentProfile.studyGoal);
        }
        if (data.quota) {
          setQuota(data.quota);
        }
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

  const handleSaveStudyProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setBusy("studyProfile");
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "saveStudyProfile",
          gradeLevel: gradeLevel.trim(),
          curriculum: curriculum.trim(),
          targetExam: targetExam.trim(),
          studyGoal: studyGoal.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        studentProfile?: StudentProfileDTO;
      };
      if (!res.ok) throw new Error(data.error ?? "Could not save study profile.");
      if (data.studentProfile) setStudyProfile(data.studentProfile);
      setNotice("Study profile saved — future papers will tailor to your goals.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save study profile.");
    } finally {
      setBusy(null);
    }
  };

  const handleResetMemory = async () => {
    setError(null);
    setNotice(null);
    setBusy("resetMemory");
    try {
      const res = await fetch("/api/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resetMemory" }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        studentProfile?: StudentProfileDTO;
      };
      if (!res.ok) throw new Error(data.error ?? "Could not reset memory.");
      if (data.studentProfile) setStudyProfile(data.studentProfile);
      setNotice("Learned topic & test-maker memory cleared.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed.");
    } finally {
      setBusy(null);
    }
  };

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
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl space-y-8 px-6 py-12 sm:py-16 lg:px-8 focus:outline-none">
      <PageHeader
        indexLabel="07 / ACCOUNT"
        title="Account & privacy."
        subtitle="Update your profile, manage sign-in credentials, download a copy of your study data, or delete your account."
      />

      {error && <EditorialError message={error} onDismiss={() => setError(null)} />}
      {notice && (
        <div
          role="status"
          className="rounded-sm border border-ink bg-surface px-4 py-3 font-mono text-xs text-ink"
        >
          ✓ {notice}
        </div>
      )}
      {loading && <EditorialLoading label="LOADING ACCOUNT SETTINGS" />}

      {!loading && account && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="space-y-5 rounded-sm border border-ink bg-surface p-6 shadow-[3px_3px_0px_var(--shadow-ink)]">
              <div className="border-b border-rule pb-4">
                <h2 className="font-serif text-2xl text-ink">Profile</h2>
                <p className="mt-1 font-mono text-[11px] text-ink-muted">
                  {account.email} · ROLE: {account.role}
                </p>
              </div>

              <form onSubmit={handleSaveName} className="space-y-4">
                <label className="block">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    DISPLAY NAME
                  </span>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                  />
                </label>
                <button
                  type="submit"
                  disabled={busy === "name"}
                  className="rounded-[4px] bg-ink px-4 py-2 font-mono text-xs font-medium text-paper hover:bg-accent-btn hover:text-accent-btn-ink disabled:opacity-50 cursor-pointer"
                >
                  {busy === "name" ? "SAVING..." : "SAVE NAME"}
                </button>
              </form>

              <div className="space-y-1 border-t border-dashed border-rule pt-4 font-mono text-[11px] text-ink-muted">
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

            <section className="space-y-5 rounded-sm border border-ink bg-surface p-6 shadow-[3px_3px_0px_var(--shadow-ink)]">
              <div className="border-b border-rule pb-4">
                <h2 className="font-serif text-2xl text-ink">
                  {account.hasPassword ? "Change Password" : "Set Email Password"}
                </h2>
                <p className="mt-1 font-mono text-[11px] text-ink-muted">
                  {account.hasPassword
                    ? "Minimum 10 characters · Signs out all devices on update"
                    : "Add an optional password so you can also sign in with email"}
                </p>
              </div>

              <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                {account.hasPassword && (
                  <label className="block">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                      CURRENT PASSWORD
                    </span>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                    />
                  </label>
                )}

                <label className="block">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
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
                    className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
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
                    className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink focus:border-ink focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={busy === "password"}
                  className="rounded-[4px] bg-accent-btn px-4 py-2 font-mono text-xs font-medium text-accent-btn-ink hover:bg-accent-btn-hover disabled:opacity-50 cursor-pointer"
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

          {quota && (
            <section className="rounded-sm border border-ink bg-surface p-5 shadow-[3px_3px_0px_var(--shadow-ink)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
                    DAILY STUDY ALLOWANCE
                  </p>
                  <p className="mt-1 font-serif text-2xl text-ink">
                    {quota.exempt
                      ? "Unlimited access"
                      : `${quota.used} / ${quota.limit} actions used today`}
                  </p>
                </div>
                <span
                  className={`rounded-[2px] border px-2.5 py-1 font-mono text-[11px] font-semibold uppercase ${
                    quota.exempt
                      ? "border-forest/50 text-forest"
                      : (quota.remaining ?? 0) === 0
                        ? "border-accent text-accent"
                        : "border-rule text-ink-muted"
                  }`}
                >
                  {quota.exempt
                    ? "UNLIMITED"
                    : `${quota.remaining ?? 0} LEFT TODAY`}
                </span>
              </div>
              {!quota.exempt && (
                <div className="mt-3 h-2 w-full overflow-hidden rounded-[2px] bg-rule">
                  <div
                    className="h-full bg-accent-btn transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((quota.used / Math.max(1, quota.limit)) * 100))}%`,
                    }}
                  />
                </div>
              )}
              <p className="mt-2 font-mono text-[11px] text-ink-muted">
                {quota.exempt
                  ? "Your account has no daily cap on scans, practice tests, grading, or scheduling."
                  : "Applies across Scan, Test, Grade, and Smart Planner. Resets daily at midnight UTC."}
              </p>
            </section>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="space-y-5 rounded-sm border border-ink bg-surface p-6 shadow-[3px_3px_0px_var(--shadow-ink)]">
              <div className="border-b border-rule pb-4">
                <h2 className="font-serif text-2xl text-ink">Study Profile</h2>
                <p className="mt-1 font-mono text-[11px] text-ink-muted">
                  Used to tailor future practice papers and revision plans
                </p>
              </div>

              <form onSubmit={handleSaveStudyProfile} className="space-y-3.5">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                      GRADE / YEAR
                    </span>
                    <input
                      type="text"
                      value={gradeLevel}
                      maxLength={60}
                      onChange={(e) => setGradeLevel(e.target.value)}
                      placeholder="e.g., Grade 10"
                      className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                      CURRICULUM / BOARD
                    </span>
                    <input
                      type="text"
                      value={curriculum}
                      maxLength={60}
                      onChange={(e) => setCurriculum(e.target.value)}
                      placeholder="e.g., CBSE, IB, AP"
                      className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    TARGET EXAM
                  </span>
                  <input
                    type="text"
                    value={targetExam}
                    maxLength={120}
                    onChange={(e) => setTargetExam(e.target.value)}
                    placeholder="e.g., Spring Finals, SAT Math"
                    className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    STUDY NOTES / GOALS
                  </span>
                  <textarea
                    rows={3}
                    value={studyGoal}
                    maxLength={500}
                    onChange={(e) => setStudyGoal(e.target.value)}
                    placeholder="e.g., Keep catching sign errors in algebra and practice timed word problems."
                    className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
                  />
                </label>

                <button
                  type="submit"
                  disabled={busy === "studyProfile"}
                  className="rounded-[4px] bg-ink px-4 py-2 font-mono text-xs font-medium text-paper hover:bg-accent-btn hover:text-accent-btn-ink disabled:opacity-50 cursor-pointer"
                >
                  {busy === "studyProfile" ? "SAVING..." : "SAVE STUDY PROFILE"}
                </button>
              </form>
            </section>

            <section className="space-y-4 rounded-sm border border-rule bg-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
                <div>
                  <h2 className="font-serif text-2xl text-ink">
                    Learned Test-Maker Memory
                  </h2>
                  <p className="mt-0.5 font-mono text-[11px] text-ink-muted">
                    {studyProfile
                      ? `${studyProfile.teacherStyle.papersAnalyzed} paper(s) analyzed · ${studyProfile.totalTestsTaken} test(s) graded`
                      : "Updates automatically as you scan and grade"}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy === "resetMemory"}
                  onClick={handleResetMemory}
                  className="rounded-[4px] border border-rule bg-paper px-3 py-1.5 font-mono text-[11px] text-ink-muted hover:border-accent hover:text-accent disabled:opacity-50 cursor-pointer"
                >
                  {busy === "resetMemory" ? "RESETTING..." : "RESET MEMORY"}
                </button>
              </div>

              {!studyProfile ||
              (studyProfile.weakTopics.length === 0 &&
                studyProfile.teacherStyle.questionHabits.length === 0 &&
                studyProfile.mistakePatterns.length === 0) ? (
                <p className="py-6 font-mono text-xs text-ink-muted">
                  NO MEMORY YET. UPLOAD PAST PAPERS IN SCAN AND COMPLETE GRADED
                  TESTS SO FUTURE PAPERS LEARN YOUR GAPS AND TEACHER HABITS.
                </p>
              ) : (
                <div className="space-y-4 text-xs">
                  {studyProfile.teacherStyle.questionHabits.length > 0 && (
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-accent">
                        TEST-MAKER HABITS &amp; TRAPS
                      </p>
                      <ul className="mt-1.5 space-y-1 text-ink">
                        {studyProfile.teacherStyle.questionHabits.slice(0, 5).map((habit, i) => (
                          <li key={i}>• {habit}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {studyProfile.weakTopics.length > 0 && (
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                        RECURRING WEAK TOPICS
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {studyProfile.weakTopics.slice(0, 6).map((item, i) => (
                          <span
                            key={i}
                            className="rounded-[2px] border border-rule bg-paper px-2 py-0.5 font-mono text-[11px] text-ink"
                          >
                            {item.topic} ×{item.count}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {studyProfile.mistakePatterns.length > 0 && (
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                        MISTAKE PATTERNS
                      </p>
                      <ul className="mt-1.5 space-y-1 text-ink-muted">
                        {studyProfile.mistakePatterns.slice(0, 4).map((m, i) => (
                          <li key={i}>
                            • {m.pattern} (×{m.count})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="space-y-4 rounded-sm border border-rule bg-surface p-6">
              <h2 className="border-b border-rule pb-3 font-serif text-2xl text-ink">
                Data &amp; Sessions
              </h2>
              <p className="text-sm text-ink-muted">
                Download a complete backup of your scans, practice tests, grading
                reports, schedule items, and bug reports.
              </p>
              <div className="flex flex-wrap gap-3">
                <a
                  href="/api/account/export"
                  download
                  className="inline-flex items-center gap-2 rounded-[4px] border border-ink bg-paper px-4 py-2 font-mono text-xs font-medium text-ink hover:bg-ink hover:text-paper"
                >
                  <Download className="h-3.5 w-3.5" /> EXPORT MY DATA
                </a>
                <button
                  type="button"
                  disabled={busy === "revoke"}
                  onClick={handleRevokeAll}
                  className="rounded-[4px] border border-rule bg-surface px-4 py-2 font-mono text-xs font-medium text-ink-muted hover:border-ink hover:text-ink disabled:opacity-50 cursor-pointer"
                >
                  {busy === "revoke" ? "SIGNING OUT..." : "SIGN OUT ALL DEVICES"}
                </button>
              </div>
            </section>

            <section className="space-y-4 rounded-sm border border-accent bg-surface p-6">
              <h2 className="border-b border-rule pb-3 font-serif text-2xl text-accent">
                Delete Account
              </h2>
              <p className="text-xs leading-relaxed text-ink-muted">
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
                  className="w-full rounded-[2px] border border-accent/60 bg-paper px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                />
                {account.hasPassword && (
                  <input
                    type="password"
                    required
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="Enter current password"
                    className="w-full rounded-[2px] border border-accent/60 bg-paper px-3 py-2 text-xs text-ink focus:border-accent focus:outline-none"
                  />
                )}
                <button
                  type="submit"
                  disabled={
                    busy === "delete" ||
                    deleteEmail.trim().toLowerCase() !== account.email.toLowerCase()
                  }
                  className="rounded-[4px] bg-accent-btn px-4 py-2 font-mono text-xs font-medium text-accent-btn-ink hover:bg-accent-btn-hover disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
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
