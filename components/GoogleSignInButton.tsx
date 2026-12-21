"use client";

import { useState } from "react";
import { GoogleIcon } from "./GoogleIcon";

interface GoogleSignInButtonProps {
  label?: string;
  compactLabel?: string;
  variant?: "primary" | "outline";
  className?: string;
}

/**
 * Reusable Google OAuth trigger button.
 * Displays a brief status message until backend OAuth routes are wired.
 */
export function GoogleSignInButton({
  label = "Sign in with Google",
  compactLabel,
  variant = "outline",
  className = "",
}: GoogleSignInButtonProps) {
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleClick = () => {
    setStatusMessage("Google Sign-In will connect once OAuth is configured.");
    window.setTimeout(() => {
      setStatusMessage(null);
    }, 3200);
  };

  const baseStyles =
    "inline-flex items-center justify-center gap-2.5 rounded-xl font-medium transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 cursor-pointer";

  const variantStyles =
    variant === "primary"
      ? "bg-indigo-600 px-5 py-3 text-sm text-white shadow-sm hover:bg-indigo-700 active:bg-indigo-800"
      : "border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700 shadow-xs hover:border-slate-300 hover:bg-slate-50 active:bg-slate-100";

  return (
    <div className="relative inline-flex flex-col items-start">
      <button
        type="button"
        onClick={handleClick}
        className={`${baseStyles} ${variantStyles} ${className}`}
      >
        <span
          className={
            variant === "primary"
              ? "flex h-5 w-5 items-center justify-center rounded-full bg-white"
              : "flex items-center justify-center"
          }
        >
          <GoogleIcon className="h-4 w-4" />
        </span>
        {compactLabel ? (
          <>
            <span className="sm:hidden">{compactLabel}</span>
            <span className="hidden sm:inline">{label}</span>
          </>
        ) : (
          <span>{label}</span>
        )}
      </button>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="absolute right-0 top-full z-50 mt-2 w-64 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600 shadow-md"
        >
          {statusMessage}
        </div>
      )}
    </div>
  );
}
