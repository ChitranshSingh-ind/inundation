"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/actions/auth";
import { SubmitButton } from "@/components/SubmitButton";
import { ThemeToggle } from "@/components/ThemeToggle";

interface AdminNavbarProps {
  adminName: string;
  adminEmail: string;
}

const ADMIN_LINKS = [
  { label: "Overview", href: "/admin", exact: true },
  { label: "Users", href: "/admin/users", exact: false },
  { label: "Activity", href: "/admin/activity", exact: false },
  { label: "Audit", href: "/admin/audit", exact: false },
  { label: "Tickets", href: "/admin/tickets", exact: false },
  { label: "Settings", href: "/admin/settings", exact: false },
];

export function AdminNavbar({ adminName, adminEmail }: AdminNavbarProps) {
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

  const isLinkActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-paper">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-6 lg:px-8">
        <Link
          href="/admin"
          className="flex shrink-0 items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
        >
          <span className="font-serif text-[26px] leading-none tracking-tight text-ink">
            Inundation<span className="text-accent">.</span>
          </span>
          <span className="rounded-[2px] border border-accent bg-surface px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
            ADMIN
          </span>
        </Link>

        <nav aria-label="Admin navigation" className="hidden items-center gap-5 md:flex lg:gap-7">
          {ADMIN_LINKS.map((item) => {
            const active = isLinkActive(item.href, item.exact);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`text-sm font-medium underline-offset-4 transition-colors duration-150 ${
                  active
                    ? "text-ink underline decoration-accent decoration-2"
                    : "text-ink-muted hover:text-ink hover:underline hover:decoration-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          <ThemeToggle />

          <Link
            href="/scan"
            className="hidden whitespace-nowrap rounded-[4px] border border-rule bg-surface px-2.5 py-1.5 font-mono text-[11px] font-medium text-ink-muted transition-colors duration-150 hover:border-ink hover:text-ink md:inline-flex"
          >
            <span className="lg:hidden">APP →</span>
            <span className="hidden lg:inline">STUDENT VIEW</span>
          </Link>

          <div className="hidden text-right xl:block">
            <p className="text-xs font-medium text-ink">{adminName}</p>
            <p className="font-mono text-[11px] text-ink-muted">{adminEmail}</p>
          </div>

          <form action={signOutAction}>
            <SubmitButton
              label="SIGN OUT"
              pendingLabel="SIGNING OUT..."
              className="whitespace-nowrap rounded-[4px] border border-ink bg-surface px-3 py-1.5 font-mono text-xs font-medium text-ink transition-colors duration-150 hover:bg-ink hover:text-paper cursor-pointer"
            />
          </form>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-controls="admin-mobile-menu"
            aria-label={mobileOpen ? "Close admin menu" : "Open admin menu"}
            className="inline-flex h-9 items-center justify-center rounded-[4px] border border-rule bg-surface px-2.5 font-mono text-xs text-ink transition-colors duration-150 hover:border-ink md:hidden cursor-pointer"
          >
            {mobileOpen ? "CLOSE" : "MENU"}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          id="admin-mobile-menu"
          aria-label="Mobile admin navigation"
          className="border-t border-rule bg-surface px-6 py-4 md:hidden"
        >
          <p className="pb-2 font-mono text-[11px] text-ink-muted">
            ADMIN · {adminEmail}
          </p>
          <ul className="flex flex-col divide-y divide-rule">
            {ADMIN_LINKS.map((item) => {
              const active = isLinkActive(item.href, item.exact);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`block py-3 text-sm font-medium underline-offset-4 ${
                      active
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
                href="/scan"
                onClick={() => setMobileOpen(false)}
                className="block py-3 font-mono text-xs font-medium text-ink-muted hover:text-ink"
              >
                SWITCH TO STUDENT VIEW →
              </Link>
            </li>
          </ul>
        </nav>
      )}
    </header>
  );
}
