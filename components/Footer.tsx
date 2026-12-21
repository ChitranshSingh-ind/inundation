import Link from "next/link";

const TOOL_LINKS = [
  { label: "Paper Scanner", href: "/scan" },
  { label: "Practice Tests", href: "/tests" },
  { label: "Handwritten Grader", href: "/grade" },
  { label: "Daily Schedule", href: "/schedule" },
];

/** Minimal footer with hackathon attribution, core tool links, and privacy note. */
export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-slate-900">Inundation</p>
            <p className="mt-1 text-sm text-slate-600">
              Built for Cosmo Hacks 2026 — Tech for Student &amp; Community Life.
            </p>
          </div>

          <nav aria-label="Core tools" className="flex flex-wrap gap-x-6 gap-y-2">
            {TOOL_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-sm font-medium text-slate-600 transition-colors hover:text-indigo-600"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="border-t border-slate-100 pt-5 text-xs text-slate-500">
          Privacy note: No sensitive personal data is required—only your school
          study materials and schedule preferences.
        </div>
      </div>
    </footer>
  );
}
