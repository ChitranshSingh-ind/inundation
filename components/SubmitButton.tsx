"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

interface SubmitButtonProps {
  label: string;
  pendingLabel?: string;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Form submit button powered by `useFormStatus()` so Server Action forms
 * immediately disable and display a spinner while the request is in flight.
 */
export function SubmitButton({
  label,
  pendingLabel,
  className = "",
  children,
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className={`inline-flex items-center justify-center gap-2 disabled:opacity-75 disabled:cursor-wait ${className}`}
    >
      {pending ? (
        <>
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
          <span>{pendingLabel ?? label}</span>
        </>
      ) : (
        children ?? label
      )}
    </button>
  );
}
