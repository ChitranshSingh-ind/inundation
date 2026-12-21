"use client";

import { useState } from "react";
import Link from "next/link";
import { GoogleSignInButton } from "./GoogleSignInButton";

const PUBLIC_LINKS = [
  { label: "Workflow", href: "/#workflow" },
  { label: "Tools", href: "/#tools" },
  { label: "Sign In", href: "/signin" },
];

/** Public-only hairline topbar. Makes zero session or user-data requests. */
export function PublicNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#DCD8CF] bg-[#F7F5F0]">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6 lg:px-8">
        <Link
          href="/"
          className="font-serif text-[26px] leading-none tracking-tight text-[#1A1A18] transition-opacity duration-150 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1A1A18]"
        >
          Inundation<span className="text-[#D94E2A]">.</span>
        </Link>

        <nav aria-label="Public navigation" className="hidden items-center gap-8 md:flex">
          {PUBLIC_LINKS.map((item) => (
            <Link
              key={item.label}
              href={item.href}
              className="text-sm font-medium text-[#5C5A54] underline-offset-4 transition-colors duration-150 hover:text-[#1A1A18] hover:underline hover:decoration-[#1A1A18]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <GoogleSignInButton
            label="Sign in with Google"
            compactLabel="Sign in"
            variant="charcoal"
          />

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
          aria-label="Mobile navigation"
          className="border-t border-[#DCD8CF] bg-[#FAF8F4] px-6 py-4 md:hidden"
        >
          <ul className="flex flex-col divide-y divide-[#DCD8CF]">
            {PUBLIC_LINKS.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="block py-3 text-sm font-medium text-[#1A1A18] underline-offset-4 hover:underline"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
