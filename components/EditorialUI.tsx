interface PageHeaderProps {
  indexLabel: string;
  title: string;
  subtitle: string;
}

/** Consistent editorial page header with monospace index and serif title. */
export function PageHeader({ indexLabel, title, subtitle }: PageHeaderProps) {
  return (
    <div className="border-b border-[#DCD8CF] pb-8">
      <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
        {indexLabel}
      </p>
      <h1 className="mt-3 font-serif text-4xl leading-tight tracking-tight text-[#1A1A18] sm:text-5xl">
        {title}
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#5C5A54] sm:text-base">
        {subtitle}
      </p>
    </div>
  );
}

interface EditorialLoadingProps {
  label: string;
}

/** Minimal monospace loading state with a subtle hairline progress bar. */
export function EditorialLoading({ label }: EditorialLoadingProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] px-5 py-4"
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs font-medium tracking-wider text-[#1A1A18]">
          {label}
        </span>
        <span className="font-mono text-[11px] text-[#5C5A54]">PLEASE WAIT</span>
      </div>
      <div className="mt-3 h-[2px] w-full overflow-hidden bg-[#DCD8CF]">
        <div className="animate-hairline-progress h-full w-2/5 bg-[#D94E2A]" />
      </div>
    </div>
  );
}

interface EditorialErrorProps {
  message: string;
  onDismiss?: () => void;
}

/** Calm, high-contrast inline error banner. */
export function EditorialError({ message, onDismiss }: EditorialErrorProps) {
  return (
    <div
      role="alert"
      className="flex items-start justify-between gap-4 rounded-sm border border-[#D94E2A] bg-[#FAF8F4] px-4 py-3"
    >
      <div>
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#D94E2A]">
          NOTICE
        </span>
        <p className="mt-0.5 text-sm text-[#1A1A18]">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 font-mono text-xs text-[#5C5A54] underline-offset-4 hover:text-[#1A1A18] hover:underline cursor-pointer"
        >
          DISMISS
        </button>
      )}
    </div>
  );
}
