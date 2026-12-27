import { signInWithGoogleAction } from "@/actions/auth";
import { GoogleIcon } from "./GoogleIcon";
import { SubmitButton } from "./SubmitButton";

interface GoogleSignInButtonProps {
  label?: string;
  compactLabel?: string;
  variant?: "charcoal" | "vermilion";
  className?: string;
  callbackUrl?: string;
}

/**
 * Tactile rectangular Google OAuth button wired to Auth.js v5 signIn("google")
 * with instant pending spinner feedback via `useFormStatus`.
 */
export function GoogleSignInButton({
  label = "Sign in with Google",
  compactLabel,
  variant = "charcoal",
  className = "",
  callbackUrl,
}: GoogleSignInButtonProps) {
  const baseStyles =
    "inline-flex items-center justify-center gap-2.5 rounded-[4px] text-sm font-medium transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1A18] cursor-pointer";

  const variantStyles =
    variant === "vermilion"
      ? "bg-[#D94E2A] px-5 py-3 text-[#FAF8F4] hover:bg-[#BF4120] active:bg-[#A6371A]"
      : "bg-[#1A1A18] px-4 py-2 text-[#F7F5F0] hover:bg-[#33332F] active:bg-[#0D0D0C]";

  const isFullWidth = className.includes("w-full");

  return (
    <form
      action={signInWithGoogleAction}
      className={isFullWidth ? "block w-full" : "inline-block"}
    >
      {callbackUrl && <input type="hidden" name="callbackUrl" value={callbackUrl} />}
      <SubmitButton
        label={label}
        pendingLabel="Opening Google..."
        className={`${baseStyles} ${variantStyles} ${className}`}
      >
        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[2px] bg-[#FAF8F4]">
          <GoogleIcon className="h-3 w-3" />
        </span>
        {compactLabel ? (
          <>
            <span className="sm:hidden">{compactLabel}</span>
            <span className="hidden sm:inline">{label}</span>
          </>
        ) : (
          <span>{label}</span>
        )}
      </SubmitButton>
    </form>
  );
}
