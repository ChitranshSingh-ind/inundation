import Link from "next/link";

const TOOL_LINKS = [
  { label: "Scan", href: "/scan" },
  { label: "Tests", href: "/tests" },
  { label: "Grade", href: "/grade" },
  { label: "Schedule", href: "/schedule" },
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
];

/** Minimal editorial footer separated by a single 1px hairline rule. */
export function Footer() {
  return (
    <footer className="border-t border-[#DCD8CF] bg-[#F7F5F0]">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-6 py-10 sm:flex-row sm:items-center lg:px-8">
        <div>
          <p className="text-sm text-[#1A1A18]">
            <span className="font-serif text-base">Inundation</span>
            <span className="text-[#5C5A54]">
              {" "}
              — Built for Cosmo Hacks 2026.
            </span>
          </p>
          <p className="mt-1 text-xs text-[#5C5A54]">
            No sensitive personal data required — only your school study
            materials and schedule preferences.
          </p>
        </div>

        <div className="flex flex-col items-start gap-2.5 sm:items-end">
          <nav aria-label="Core tools and legal" className="flex flex-wrap gap-x-5 gap-y-2">
            {TOOL_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-xs font-medium text-[#5C5A54] underline-offset-4 transition-colors duration-150 hover:text-[#1A1A18] hover:underline"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <p className="font-mono text-[11px] tracking-wider text-[#5C5A54]">
            SYNCED SERVER-SIDE · GOOGLE OAUTH
          </p>
        </div>
      </div>
    </footer>
  );
}
