"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/actions/auth";
import { BugReportButton } from "@/components/BugReportButton";
import { SubmitButton } from "@/components/SubmitButton";
import { ThemeToggle } from "@/components/ThemeToggle";

interface WorkspaceNavbarProps {
  userName: string;
  userEmail: string;
  isAdmin?: boolean;
}

const WORKSPACE_LINKS = [
  { label: "Scan", href: "/scan" },
  { label: "Tests", href: "/tests" },
  { label: "Grade", href: "/grade" },
  { label: "Schedule", href: "/schedule" },
  { label: "Predict", href: "/predict" },
  { label: "Progress", href: "/progress" },
];

export function WorkspaceNavbar({
  userName,
  userEmail,
  isAdmin = false,
}: WorkspaceNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!mobileOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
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
    <header className="sticky top-0 z-40 border-b border-rule bg-paper print:hidden">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 lg:px-8">
        <Link
          href="/scan"
          className="font-serif text-[26px] leading-none tracking-tight text-ink transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
        >
          Inundation<span className="text-accent">.</span>
        </Link>

        <nav aria-label="Workspace navigation" className="hidden items-center gap-6 md:flex lg:gap-7">
          {WORKSPACE_LINKS.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`text-sm font-medium underline-offset-4 transition-colors duration-150 ${
                  isActive
                    ? "text-ink underline decoration-accent decoration-2"
                    : "text-ink-muted hover:text-ink hover:underline hover:decoration-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2.5">
          <ThemeToggle />
          <BugReportButton variant="desktop" />
          {isAdmin && (
            <Link
              href="/admin"
              className="hidden rounded-[4px] border border-accent bg-surface px-2.5 py-1.5 font-mono text-[11px] font-semibold text-accent transition-colors duration-150 hover:bg-accent-btn hover:text-accent-btn-ink sm:inline-flex"
            >
              ADMIN
            </Link>
          )}
          <Link
            href="/settings"
            aria-current={pathname === "/settings" ? "page" : undefined}
            title="Account & privacy settings"
            className={`hidden text-right transition-opacity hover:opacity-75 sm:block ${
              pathname === "/settings" ? "underline decoration-accent decoration-2 underline-offset-4" : ""
            }`}
          >
            <p className="text-xs font-medium text-ink">{userName}</p>
            <p className="font-mono text-[11px] text-ink-muted">{userEmail}</p>
          </Link>

          <form action={signOutAction}>
            <SubmitButton
              label="SIGN OUT"
              pendingLabel="SIGNING OUT..."
              className="rounded-[4px] border border-ink bg-surface px-3 py-1.5 font-mono text-xs font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-paper cursor-pointer"
            />
          </form>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="workspace-mobile-menu"
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-9 items-center justify-center rounded-[4px] border border-rule bg-surface px-2.5 font-mono text-xs text-ink transition-colors duration-150 hover:border-ink md:hidden cursor-pointer"
          >
            {mobileOpen ? "CLOSE" : "MENU"}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="workspace-mobile-menu"
          aria-label="Mobile workspace navigation"
          className="border-t border-rule bg-surface px-6 py-4 md:hidden"
        >
          <p className="pb-2 font-mono text-[11px] text-ink-muted">
            SIGNED IN AS {userEmail}
          </p>
          <ul className="flex flex-col divide-y divide-rule">
            {WORKSPACE_LINKS.map((item) => {
              const isActive = pathname === item.href;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={isActive ? "page" : undefined}
                    className={`block py-3 text-sm font-medium underline-offset-4 ${
                      isActive
                        ? "text-ink underline decoration-accent decoration-2"
                        : "text-ink-muted hover:text-ink hover:underline"
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
            <li>
              <Link
                href="/settings"
                aria-current={pathname === "/settings" ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={`block py-3 text-sm font-medium underline-offset-4 ${
                  pathname === "/settings"
                    ? "text-ink underline decoration-accent decoration-2"
                    : "text-ink-muted hover:text-ink hover:underline"
                }`}
              >
                Account &amp; Privacy
              </Link>
            </li>
            <li>
              <BugReportButton
                variant="mobile"
                onOpen={() => setMobileOpen(false)}
              />
            </li>
            {isAdmin && (
              <li>
                <Link
                  href="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="block py-3 font-mono text-xs font-semibold uppercase tracking-wider text-accent hover:underline"
                >
                  Admin Panel →
                </Link>
              </li>
            )}
          </ul>
        </nav>
      )}
    </header>
  );
}
