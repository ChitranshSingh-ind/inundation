"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOutAction } from "@/actions/auth";
import { BugReportButton } from "@/components/BugReportButton";
import { SubmitButton } from "@/components/SubmitButton";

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
  { label: "Progress", href: "/progress" },
];

/** Authenticated student workspace topbar with active route indicator and sign-out. */
export function WorkspaceNavbar({
  userName,
  userEmail,
  isAdmin = false,
}: WorkspaceNavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-[#DCD8CF] bg-[#F7F5F0] print:hidden">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 lg:px-8">
        <Link
          href="/scan"
          className="font-serif text-[26px] leading-none tracking-tight text-[#1A1A18] transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1A1A18]"
        >
          Inundation<span className="text-[#D94E2A]">.</span>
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
                    ? "text-[#1A1A18] underline decoration-[#D94E2A] decoration-2"
                    : "text-[#5C5A54] hover:text-[#1A1A18] hover:underline hover:decoration-[#1A1A18]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          <BugReportButton variant="desktop" />
          {isAdmin && (
            <Link
              href="/admin"
              className="hidden rounded-[4px] border border-[#D94E2A] bg-[#FAF8F4] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#D94E2A] transition-colors duration-150 hover:bg-[#D94E2A] hover:text-[#FAF8F4] sm:inline-flex"
            >
              ADMIN
            </Link>
          )}
          <Link
            href="/settings"
            aria-current={pathname === "/settings" ? "page" : undefined}
            title="Account & privacy settings"
            className={`hidden text-right transition-opacity hover:opacity-75 sm:block ${
              pathname === "/settings" ? "underline decoration-[#D94E2A] decoration-2 underline-offset-4" : ""
            }`}
          >
            <p className="text-xs font-medium text-[#1A1A18]">{userName}</p>
            <p className="font-mono text-[10px] text-[#5C5A54]">{userEmail}</p>
          </Link>

          <form action={signOutAction}>
            <SubmitButton
              label="SIGN OUT"
              pendingLabel="SIGNING OUT..."
              className="rounded-[4px] border border-[#1A1A18] bg-[#FAF8F4] px-3 py-1.5 font-mono text-xs font-medium text-[#1A1A18] transition-colors duration-150 hover:bg-[#1A1A18] hover:text-[#F7F5F0] cursor-pointer"
            />
          </form>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-9 items-center justify-center rounded-[4px] border border-[#DCD8CF] bg-[#FAF8F4] px-2.5 font-mono text-xs text-[#1A1A18] transition-colors duration-150 hover:border-[#1A1A18] md:hidden"
          >
            {mobileOpen ? "CLOSE" : "MENU"}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile workspace navigation"
          className="border-t border-[#DCD8CF] bg-[#FAF8F4] px-6 py-4 md:hidden"
        >
          <p className="pb-2 font-mono text-[11px] text-[#5C5A54]">
            SIGNED IN AS {userEmail}
          </p>
          <ul className="flex flex-col divide-y divide-[#DCD8CF]">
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
                href="/settings"
                aria-current={pathname === "/settings" ? "page" : undefined}
                onClick={() => setMobileOpen(false)}
                className={`block py-3 text-sm font-medium underline-offset-4 ${
                  pathname === "/settings"
                    ? "text-[#1A1A18] underline decoration-[#D94E2A] decoration-2"
                    : "text-[#5C5A54] hover:text-[#1A1A18] hover:underline"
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
                  className="block py-3 font-mono text-xs font-semibold uppercase tracking-wider text-[#D94E2A] hover:underline"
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
