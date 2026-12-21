"use client";

import { useState } from "react";
import Link from "next/link";
import { GoogleSignInButton } from "./GoogleSignInButton";

interface LedgerEntry {
  index: string;
  subject: string;
  topic: string;
  note: string;
  tag: string;
  tagColor: string;
  timeSlot: string;
}

const LEDGER_ENTRIES: LedgerEntry[] = [
  {
    index: "01",
    subject: "MATH",
    topic: "Quadratic Equations",
    note: "2 factoring gaps from Tuesday's quiz",
    tag: "P1 · 45m",
    tagColor: "text-[#D94E2A]",
    timeSlot: "16:30",
  },
  {
    index: "02",
    subject: "PHYSICS",
    topic: "Kinematics Graphs",
    note: "Velocity-time slope & area drill",
    tag: "P2 · 30m",
    tagColor: "text-[#B8860B]",
    timeSlot: "17:20",
  },
  {
    index: "03",
    subject: "LIFE",
    topic: "Robotics Club & Dinner",
    note: "Locked free time — no study overflow",
    tag: "PROTECTED",
    tagColor: "text-[#1E4D3B]",
    timeSlot: "18:00",
  },
];

/** Asymmetric split hero with editorial typography and tactile Study Ledger card. */
export function Hero() {
  const [checkedRows, setCheckedRows] = useState<Record<string, boolean>>({});

  const toggleRow = (index: string) => {
    setCheckedRows((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  return (
    <section className="paper-grid-bg border-b border-[#DCD8CF]">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 sm:py-20 lg:grid-cols-12 lg:gap-12 lg:px-8 lg:py-24">
        {/* Left Column (60%) */}
        <div className="lg:col-span-7">
          <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
            COSMO HACKS 2026 · STUDENT STUDY COMPANION
          </p>

          <h1 className="mt-5 font-serif text-4xl leading-[1.08] tracking-tight text-[#1A1A18] sm:text-5xl lg:text-[3.5rem]">
            Turn a flood of school papers into a clear plan.
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[#5C5A54] sm:text-lg">
            Scan worksheets and past tests to spot weak topics, generate custom
            practice quizzes, grade handwritten answers, and fit revision into a
            balanced daily schedule.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-6">
            <GoogleSignInButton
              label="Start with Google"
              variant="vermilion"
            />
            <Link
              href="#workflow"
              className="text-sm font-medium text-[#1A1A18] underline decoration-[#1A1A18] underline-offset-4 transition-colors duration-150 hover:text-[#D94E2A] hover:decoration-[#D94E2A]"
            >
              See the 4-step loop ↓
            </Link>
          </div>
        </div>

        {/* Right Column (40%): Tactile Study Ledger Card */}
        <div className="lg:col-span-5">
          <div className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] shadow-[4px_4px_0px_#1A1A18]">
            {/* Ledger Header */}
            <div className="flex items-center justify-between border-b border-[#1A1A18] px-5 py-3.5">
              <span className="font-mono text-xs font-medium tracking-wider text-[#1A1A18]">
                REVISION LEDGER · TERM 02
              </span>
              <span className="font-mono text-[11px] text-[#5C5A54]">
                75m TOTAL
              </span>
            </div>

            {/* Ledger Rows */}
            <div className="divide-y divide-dashed divide-[#DCD8CF]">
              {LEDGER_ENTRIES.map((entry) => {
                const isChecked = Boolean(checkedRows[entry.index]);
                return (
                  <button
                    key={entry.index}
                    type="button"
                    onClick={() => toggleRow(entry.index)}
                    aria-pressed={isChecked}
                    className="group flex w-full items-start justify-between gap-4 px-5 py-4 text-left transition-colors duration-150 hover:bg-[#F7F5F0] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1A1A18] cursor-pointer"
                  >
                    <div className="flex items-start gap-3.5">
                      <span className="mt-0.5 font-mono text-xs text-[#5C5A54]">
                        {isChecked ? "[×]" : entry.index}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] tracking-wider text-[#5C5A54]">
                            {entry.subject}
                          </span>
                          <span className="font-mono text-[10px] text-[#DCD8CF]">
                            /
                          </span>
                          <span className="font-mono text-[10px] text-[#5C5A54]">
                            {entry.timeSlot}
                          </span>
                        </div>
                        <p
                          className={`mt-0.5 text-sm font-semibold transition-colors duration-150 ${
                            isChecked
                              ? "text-[#5C5A54] line-through"
                              : "text-[#1A1A18]"
                          }`}
                        >
                          {entry.topic}
                        </p>
                        <p className="mt-0.5 text-xs text-[#5C5A54]">
                          {entry.note}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 pt-0.5 font-mono text-xs font-semibold tracking-tight ${
                        isChecked ? "text-[#5C5A54]" : entry.tagColor
                      }`}
                    >
                      {entry.tag}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Ledger Footer */}
            <div className="flex items-center justify-between border-t border-[#DCD8CF] bg-[#F7F5F0] px-5 py-3 font-mono text-[11px] text-[#5C5A54]">
              <span>CLICK ANY ROW TO CHECK OFF</span>
              <span className="text-[#1E4D3B]">BALANCED</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
