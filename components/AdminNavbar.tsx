"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/actions/auth";
import { SubmitButton } from "@/components/SubmitButton";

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

/** Sticky editorial topbar for the database-backed Admin Panel. */
export function AdminNavbar({ adminName, adminEmail }: AdminNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  const isLinkActive = (href: string, exact: boolean) =>
    exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 border-b border-[#DCD8CF] bg-[#F7F5F0]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-6 lg:px-8">
        <Link
          href="/admin"
          className="flex shrink-0 items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1A1A18]"
        >
          <span className="font-serif text-[26px] leading-none tracking-tight text-[#1A1A18]">
            Inundation<span className="text-[#D94E2A]">.</span>
          </span>
          <span className="rounded-[2px] border border-[#D94E2A] bg-[#FAF8F4] px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#D94E2A]">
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
                    ? "text-[#1A1A18] underline decoration-[#D94E2A] decoration-2"
                    : "text-[#5C5A54] hover:text-[#1A1A18] hover:underline hover:decoration-[#1A1A18]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2.5">
          {/* Visible from md (768px) upward so there is no dead zone on tablets/narrow laptops */}
          <Link
            href="/scan"
            className="hidden whitespace-nowrap rounded-[4px] border border-[#DCD8CF] bg-[#FAF8F4] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#5C5A54] transition-colors duration-150 hover:border-[#1A1A18] hover:text-[#1A1A18] md:inline-flex"
          >
            <span className="lg:hidden">APP →</span>
            <span className="hidden lg:inline">STUDENT VIEW</span>
          </Link>

          <div className="hidden text-right xl:block">
            <p className="text-xs font-medium text-[#1A1A18]">{adminName}</p>
            <p className="font-mono text-[10px] text-[#5C5A54]">{adminEmail}</p>
          </div>

          <form action={signOutAction}>
            <SubmitButton
              label="SIGN OUT"
              pendingLabel="SIGNING OUT..."
              className="whitespace-nowrap rounded-[4px] border border-[#1A1A18] bg-[#FAF8F4] px-3 py-1.5 font-mono text-xs font-medium text-[#1A1A18] transition-colors duration-150 hover:bg-[#1A1A18] hover:text-[#F7F5F0] cursor-pointer"
            />
          </form>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close admin menu" : "Open admin menu"}
            className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#DCD8CF] bg-[#FAF8F4] px-2.5 font-mono text-xs text-[#1A1A18] transition-colors duration-150 hover:border-[#1A1A18] md:hidden"
          >
            {mobileOpen ? "CLOSE" : "MENU"}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile admin navigation"
          className="border-t border-[#DCD8CF] bg-[#FAF8F4] px-6 py-4 md:hidden"
        >
          <p className="pb-2 font-mono text-[11px] text-[#5C5A54]">
            ADMIN · {adminEmail}
          </p>
          <ul className="flex flex-col divide-y divide-[#DCD8CF]">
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
                        ? "text-[#1A1A18] underline decoration-[#D94E2A] decoration-2"
                        : "text-[#5C5A54] hover:text-[#1A1A18] hover:underline"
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
                className="block py-3 font-mono text-xs font-medium text-[#5C5A54] hover:text-[#1A1A18]"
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
