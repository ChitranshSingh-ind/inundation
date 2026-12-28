interface PageHeaderProps {
  indexLabel: string;
  title: string;
  subtitle: string;
}

/** Consistent editorial page header with monospace index and serif title. */
export function PageHeader({ indexLabel, title, subtitle }: PageHeaderProps) {
  return (
    <div className="border-b border-rule pb-8">
      <p className="font-mono text-xs uppercase tracking-widest text-ink-muted">
        {indexLabel}
      </p>
      <h1 className="mt-3 font-serif text-4xl leading-tight tracking-tight text-ink sm:text-5xl">
        {title}
      </h1>
      <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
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
      className="rounded-sm border border-ink bg-surface px-5 py-4"
    >
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs font-medium tracking-wider text-ink">
          {label}
        </span>
        <span className="font-mono text-[11px] text-ink-muted">PLEASE WAIT</span>
      </div>
      <div className="mt-3 h-[2px] w-full overflow-hidden bg-rule">
        <div className="animate-hairline-progress h-full w-2/5 bg-accent-btn" />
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
      className="flex items-start justify-between gap-4 rounded-sm border border-accent bg-surface px-4 py-3"
    >
      <div>
        <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-accent">
          NOTICE
        </span>
        <p className="mt-0.5 text-sm text-ink">{message}</p>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 font-mono text-xs text-ink-muted underline-offset-4 hover:text-ink hover:underline cursor-pointer"
        >
          DISMISS
        </button>
      )}
    </div>
  );
}
