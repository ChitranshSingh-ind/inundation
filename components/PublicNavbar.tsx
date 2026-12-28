"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { ThemeToggle } from "./ThemeToggle";

const PUBLIC_LINKS = [
  { label: "Workflow", href: "/#workflow" },
  { label: "Privacy", href: "/privacy" },
  { label: "Sign in", href: "/signin" },
];

/** Public-only hairline topbar with theme toggle and responsive menu. */
export function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
      }
    };

    const mediaQuery = window.matchMedia("(min-width: 768px)");
    const handleResize = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    mediaQuery.addEventListener("change", handleResize);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      mediaQuery.removeEventListener("change", handleResize);
    };
  }, [mobileOpen]);

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 lg:px-8">
        <Link
          href="/"
          className="font-serif text-[26px] leading-none tracking-tight text-ink transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
        >
          Inundation<span className="text-accent">.</span>
        </Link>

        <nav aria-label="Public navigation" className="hidden items-center gap-8 md:flex">
          {PUBLIC_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-sm font-medium text-ink-muted underline-offset-4 transition-colors duration-150 hover:text-ink hover:underline hover:decoration-ink"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />

          <GoogleSignInButton
            label="Continue with Google"
            compactLabel="Google"
            variant="charcoal"
          />

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="public-mobile-menu"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-9 items-center justify-center rounded-[4px] border border-rule bg-surface px-2.5 font-mono text-xs text-ink transition-colors duration-150 hover:border-ink md:hidden cursor-pointer"
          >
            {mobileOpen ? "CLOSE" : "MENU"}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="public-mobile-menu"
          aria-label="Mobile navigation"
          className="border-t border-rule bg-surface px-6 py-4 md:hidden"
        >
          <ul className="flex flex-col divide-y divide-rule">
            {PUBLIC_LINKS.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block py-3 text-sm font-medium text-ink underline-offset-4 hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
            <li>
              <Link
                href="/signup"
                onClick={() => setMobileOpen(false)}
                className="block py-3 text-sm font-medium text-accent underline-offset-4 hover:underline"
              >
                Create account
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
