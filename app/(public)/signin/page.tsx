import Link from "next/link";
import { GoogleSignInButton } from "@/components/GoogleSignInButton";

const ERROR_MESSAGES: Record<string, string> = {
  oauth_unconfigured:
    "Google OAuth environment variables (AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, AUTH_SECRET) are not configured on the server yet.",
  oauth_denied: "Google sign-in was cancelled before completion.",
  invalid_state: "Your sign-in session expired or had an invalid CSRF state. Please try again.",
  token_exchange_failed: "Could not complete token exchange with Google. Please try again.",
  userinfo_failed: "Could not verify your Google account profile.",
  unverified_email: "A verified Google email address is required to access your study ledger.",
  oauth_failed: "An unexpected error occurred during Google sign-in.",
};

interface SignInPageProps {
  searchParams: Promise<{ error?: string }>;
}

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;
  const errorMessage = params.error
    ? ERROR_MESSAGES[params.error] ?? ERROR_MESSAGES.oauth_failed
    : null;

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
          Sign in with Google to access your private paper scans, custom practice
          sheets, handwritten grading reports, and daily schedule.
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

        <div className="mt-7">
          <GoogleSignInButton
            label="Continue with Google"
            variant="vermilion"
            className="w-full"
          />
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-dashed border-[#DCD8CF] pt-4 font-mono text-[11px] text-[#5C5A54]">
          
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
