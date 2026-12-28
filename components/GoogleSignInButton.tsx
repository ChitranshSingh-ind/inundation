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

export function GoogleSignInButton({
  label = "Sign in with Google",
  compactLabel,
  variant = "charcoal",
  className = "",
  callbackUrl,
}: GoogleSignInButtonProps) {
  const baseStyles =
    "inline-flex items-center justify-center gap-2.5 rounded-[4px] text-sm font-medium transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink cursor-pointer";

  const variantStyles =
    variant === "vermilion"
      ? "bg-accent-btn px-5 py-3 text-accent-btn-ink hover:bg-accent-btn-hover active:bg-accent-btn-active"
      : "bg-ink px-4 py-2 text-paper hover:bg-ink-hover active:bg-ink-active";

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
