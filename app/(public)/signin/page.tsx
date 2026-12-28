import type { Metadata } from "next";
import Link from "next/link";
import { signInWithCredentialsAction } from "@/actions/auth";
import { FormPendingBar } from "@/components/FormPendingBar";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { SubmitButton } from "@/components/SubmitButton";
import { isSafeRelativePath } from "@/lib/admin-auth";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to your private Inundation study ledger with Google or email and password.",
};

const ERROR_MESSAGES: Record<string, string> = {
  CredentialsSignin:
    "Invalid email or password. Please check your credentials and try again.",
  OAuthAccountNotLinked:
    "This email is already associated with another sign-in method.",
  Configuration: "Sign-in is temporarily unavailable. Please try again later.",
  AccessDenied: "Sign-in was cancelled or denied.",
  Suspended: "This account has been suspended. Please contact support.",
  Default: "Could not complete sign-in. Please try again.",
};

interface SignInPageProps {
  searchParams: Promise<{ error?: string; callbackUrl?: string }>;
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const errorMessage = params.error
    ? ERROR_MESSAGES[params.error] ?? ERROR_MESSAGES.Default
    : null;
  const safeCallbackUrl = isSafeRelativePath(params.callbackUrl)
    ? params.callbackUrl.trim()
    : "";

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center justify-center px-6 py-16 lg:px-8 focus:outline-none"
    >
      <div className="w-full max-w-md rounded-sm border border-ink bg-surface p-8 shadow-[4px_4px_0px_var(--shadow-ink)]">
        <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
          STUDENT WORKSPACE · SIGN IN
        </p>

        <h1 className="mt-3 font-serif text-3xl tracking-tight text-ink sm:text-4xl">
          Open your study ledger.
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-ink-muted">
          Sign in with Google or your email and password to access your private
          paper scans, practice sheets, grading reports, and schedule.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mt-5 rounded-[2px] border border-accent bg-paper px-4 py-3"
          >
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
              SIGN-IN NOTICE
            </p>
            <p className="mt-1 text-xs leading-relaxed text-ink">
              {errorMessage}
            </p>
          </div>
        )}

        <form action={signInWithCredentialsAction} className="mt-6 space-y-4">
          {safeCallbackUrl && (
            <input type="hidden" name="callbackUrl" value={safeCallbackUrl} />
          )}
          <label className="block">
            <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              EMAIL
            </span>
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="student@school.edu"
              className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              PASSWORD
            </span>
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
            />
          </label>

          <FormPendingBar label="OPENING YOUR LEDGER..." />

          <SubmitButton
            label="Sign in with Email"
            pendingLabel="Signing in..."
            className="w-full rounded-[4px] bg-accent-btn px-5 py-2.5 text-sm font-medium text-accent-btn-ink transition-colors duration-150 ease-out hover:bg-accent-btn-hover active:bg-accent-btn-active cursor-pointer"
          />
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-rule" />
          <span className="font-mono text-[11px] uppercase tracking-widest text-ink-muted">
            OR
          </span>
          <div className="h-px flex-1 bg-rule" />
        </div>

        <div>
          <GoogleSignInButton
            label="Continue with Google"
            variant="charcoal"
            className="w-full"
            callbackUrl={safeCallbackUrl || undefined}
          />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-rule pt-4 font-mono text-[11px] text-ink-muted">
          <Link
            href={
              safeCallbackUrl
                ? `/signup?callbackUrl=${encodeURIComponent(safeCallbackUrl)}`
                : "/signup"
            }
            className="text-accent underline underline-offset-4 hover:text-ink"
          >
            CREATE ACCOUNT →
          </Link>
          <Link
            href="/"
            className="text-ink underline underline-offset-4 hover:text-accent"
          >
            ← BACK
          </Link>
        </div>
      </div>
    </main>
  );
}
