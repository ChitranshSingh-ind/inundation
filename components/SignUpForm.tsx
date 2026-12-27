"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import { signInWithCredentialsAction } from "@/actions/auth";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

export function SignUpForm({ callbackUrl }: { callbackUrl?: string }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError("Please enter your name (at least 2 characters).");
      return;
    }
    if (password.length < 10) {
      setError("Password must be at least 10 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          password,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not create your account.");
        setSubmitting(false);
        return;
      }

      // Sign in automatically using the existing server action (throws NEXT_REDIRECT on success).
      const formData = new FormData();
      formData.set("email", email.trim());
      formData.set("password", password);
      if (callbackUrl) formData.set("callbackUrl", callbackUrl);
      await signInWithCredentialsAction(formData);
    } catch (err) {
      // Next.js redirect() throws NEXT_REDIRECT inside server actions.
      const digest = (err as { digest?: string } | null)?.digest;
      if (typeof digest === "string" && digest.startsWith("NEXT_REDIRECT")) {
        throw err;
      }
      setError("Account created, but auto sign-in failed. Please sign in manually.");
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-md rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-8 shadow-[4px_4px_0px_#1A1A18]">
      <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
        STUDENT WORKSPACE · REGISTRATION
      </p>

      <h1 className="mt-3 font-serif text-3xl tracking-tight text-[#1A1A18] sm:text-4xl">
        Create your study ledger.
      </h1>

      <p className="mt-3 text-sm leading-relaxed text-[#5C5A54]">
        Start a private account to save paper scans, custom practice sheets,
        handwritten grading reports, and your balanced daily schedule.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-[2px] border border-[#D94E2A] bg-[#F7F5F0] px-4 py-3"
        >
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D94E2A]">
            SIGN-UP NOTICE
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#1A1A18]">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <label className="block">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
            FULL NAME
          </span>
          <input
            type="text"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Alex Rivera"
            className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
            EMAIL
          </span>
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="student@school.edu"
            className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
          />
        </label>

        <label className="block">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
            PASSWORD (MIN 10 CHARACTERS)
          </span>
          <input
            type="password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••••"
            className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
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
            placeholder="••••••••••"
            className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
          />
        </label>

        {submitting && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-[2px] border border-[#1A1A18] bg-[#F7F5F0] px-3.5 py-2.5"
          >
            <div className="flex items-center gap-2 font-mono text-[11px] font-medium tracking-wider text-[#1A1A18]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D94E2A]" aria-hidden="true" />
              <span>CREATING ACCOUNT &amp; SIGNING IN...</span>
            </div>
            <div className="mt-2 h-[2px] w-full overflow-hidden bg-[#DCD8CF]">
              <div className="animate-hairline-progress h-full w-2/5 bg-[#D94E2A]" />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          aria-busy={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#D94E2A] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors duration-150 hover:bg-[#BF4120] disabled:opacity-75 disabled:cursor-wait cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Creating account...</span>
            </>
          ) : (
            "Create Account"
          )}
        </button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-[#DCD8CF]" />
        <span className="font-mono text-[10px] uppercase tracking-widest text-[#5C5A54]">
          OR
        </span>
        <div className="h-px flex-1 bg-[#DCD8CF]" />
      </div>

      <GoogleSignInButton
        label="Continue with Google"
        variant="charcoal"
        className="w-full"
        callbackUrl={callbackUrl}
      />

      <div className="mt-6 flex items-center justify-between border-t border-dashed border-[#DCD8CF] pt-4 font-mono text-[11px] text-[#5C5A54]">
        <span>ALREADY REGISTERED?</span>
        <Link
          href="/signin"
          className="text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A]"
        >
          SIGN IN →
        </Link>
      </div>
    </div>
  );
}
