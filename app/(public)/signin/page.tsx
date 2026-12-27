import Link from "next/link";
import { signInWithCredentialsAction } from "@/actions/auth";
import { FormPendingBar } from "@/components/FormPendingBar";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";
import { SubmitButton } from "@/components/SubmitButton";

import { isSafeRelativePath } from "@/lib/admin-auth";

const ERROR_MESSAGES: Record<string, string> = {
  CredentialsSignin: "Invalid email or password. Please check your credentials and try again.",
  OAuthAccountNotLinked: "This email is already associated with another sign-in method.",
  Configuration: "Authentication provider is not configured on the server yet.",
  AccessDenied: "Sign-in was cancelled or denied.",
  Suspended: "This account has been suspended. Please contact an administrator.",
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
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center justify-center px-6 py-16 lg:px-8">
      <div className="w-full max-w-md rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-8 shadow-[4px_4px_0px_#1A1A18]">
        <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
          STUDENT WORKSPACE · AUTHENTICATION
        </p>

        <h1 className="mt-3 font-serif text-3xl tracking-tight text-[#1A1A18] sm:text-4xl">
          Open your study ledger.
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-[#5C5A54]">
          Sign in with Google or your email and password to access your private
          paper scans, custom practice sheets, grading reports, and schedule.
        </p>

        {errorMessage && (
          <div
            role="alert"
            className="mt-5 rounded-[2px] border border-[#D94E2A] bg-[#F7F5F0] px-4 py-3"
          >
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D94E2A]">
              SIGN-IN NOTICE
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#1A1A18]">
              {errorMessage}
            </p>
          </div>
        )}

        <form action={signInWithCredentialsAction} className="mt-6 space-y-4">
          {safeCallbackUrl && (
            <input type="hidden" name="callbackUrl" value={safeCallbackUrl} />
          )}
          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
              EMAIL
            </span>
            <input
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="student@school.edu"
              className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
              PASSWORD
            </span>
            <input
              type="password"
              name="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
            />
          </label>

          <FormPendingBar label="VERIFYING CREDENTIALS & OPENING LEDGER..." />

          <SubmitButton
            label="Sign in with Email"
            pendingLabel="Signing in..."
            className="w-full rounded-[4px] bg-[#D94E2A] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors duration-150 ease-out hover:bg-[#BF4120] active:bg-[#A6371A] cursor-pointer"
          />
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#DCD8CF]" />
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#5C5A54]">
            OR
          </span>
          <div className="h-px flex-1 bg-[#DCD8CF]" />
        </div>

        <div>
          <GoogleSignInButton
            label="Continue with Google"
            variant="charcoal"
            className="w-full"
            callbackUrl={safeCallbackUrl || undefined}
          />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#DCD8CF] pt-4 font-mono text-[11px] text-[#5C5A54]">
          <Link
            href={
              safeCallbackUrl
                ? `/signup?callbackUrl=${encodeURIComponent(safeCallbackUrl)}`
                : "/signup"
            }
            className="text-[#D94E2A] underline underline-offset-4 hover:text-[#1A1A18]"
          >
            CREATE ACCOUNT →
          </Link>
          <Link
            href="/"
            className="text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A]"
          >
            ← BACK
          </Link>
        </div>
      </div>
    </main>
  );
}
