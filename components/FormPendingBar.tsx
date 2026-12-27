"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";

interface FormPendingBarProps {
  label: string;
}

/** Shows a hairline progress banner inside any Server Action form while pending. */
export function FormPendingBar({ label }: FormPendingBarProps) {
  const { pending } = useFormStatus();
  if (!pending) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-[2px] border border-[#1A1A18] bg-[#F7F5F0] px-3.5 py-2.5"
    >
      <div className="flex items-center gap-2 font-mono text-[11px] font-medium tracking-wider text-[#1A1A18]">
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D94E2A]" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className="mt-2 h-[2px] w-full overflow-hidden bg-[#DCD8CF]">
        <div className="animate-hairline-progress h-full w-2/5 bg-[#D94E2A]" />
      </div>
    </div>
  );
}
