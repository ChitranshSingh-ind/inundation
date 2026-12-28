"use client";

import { useState } from "react";

interface LedgerEntry {
  index: string;
  subject: string;
  topic: string;
  note: string;
  minutes: number;
  tag: string;
  tagClass: string;
  timeSlot: string;
  locked?: boolean;
}

const LEDGER_ENTRIES: LedgerEntry[] = [
  {
    index: "01",
    subject: "MATH",
    topic: "Quadratic Equations",
    note: "2 factoring gaps from Tuesday's quiz",
    minutes: 45,
    tag: "P1 · 45m",
    tagClass: "text-accent",
    timeSlot: "16:30",
  },
  {
    index: "02",
    subject: "PHYSICS",
    topic: "Kinematics Graphs",
    note: "Velocity-time slope & area drill",
    minutes: 30,
    tag: "P2 · 30m",
    tagClass: "text-gold",
    timeSlot: "17:20",
  },
  {
    index: "03",
    subject: "LIFE",
    topic: "Robotics Club & Dinner",
    note: "Locked free time — no study overflow",
    minutes: 0,
    tag: "PROTECTED",
    tagClass: "text-forest",
    timeSlot: "18:00",
    locked: true,
  },
];

const CHECKABLE_ENTRIES = LEDGER_ENTRIES.filter((entry) => !entry.locked);
const TOTAL_STUDY_MINUTES = CHECKABLE_ENTRIES.reduce(
  (sum, entry) => sum + entry.minutes,
  0
);

/** Interactive sample Revision Ledger card displayed in the hero. */
export function RevisionLedger() {
  const [checkedRows, setCheckedRows] = useState<Record<string, boolean>>({});

  const toggleRow = (index: string) => {
    setCheckedRows((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const completedCount = CHECKABLE_ENTRIES.filter((entry) =>
    Boolean(checkedRows[entry.index])
  ).length;
  const remainingMinutes = CHECKABLE_ENTRIES.reduce(
    (sum, entry) => sum + (checkedRows[entry.index] ? 0 : entry.minutes),
    0
  );

  return (
    <div className="rounded-sm border border-ink bg-surface shadow-[4px_4px_0px_var(--shadow-ink)]">
      {/* Ledger Header */}
      <div className="flex items-center justify-between border-b border-ink px-5 py-3.5">
        <span className="font-mono text-xs font-medium tracking-wider text-ink">
          REVISION LEDGER · TERM 02
        </span>
        <span className="font-mono text-[11px] text-ink-muted">
          {remainingMinutes === 0
            ? "ALL DONE"
            : `${remainingMinutes}m / ${TOTAL_STUDY_MINUTES}m`}
        </span>
      </div>

      {/* Ledger Rows */}
      <div className="divide-y divide-dashed divide-rule">
        {LEDGER_ENTRIES.map((entry) => {
          const isChecked = Boolean(checkedRows[entry.index]);

          const content = (
            <>
              <div className="flex items-start gap-3">
                <span className="mt-0.5 w-7 shrink-0 font-mono text-xs text-ink-muted">
                  {entry.locked ? entry.index : isChecked ? "[×]" : entry.index}
                </span>
                <div>
                  <div className="flex items-center gap-2 font-mono text-[11px] tracking-wider text-ink-muted">
                    <span>{entry.subject}</span>
                    <span aria-hidden="true" className="text-rule">
                      /
                    </span>
                    <span>{entry.timeSlot}</span>
                  </div>
                  <p
                    className={`mt-0.5 text-sm font-semibold transition-colors duration-150 ${
                      isChecked ? "text-ink-muted line-through" : "text-ink"
                    }`}
                  >
                    {entry.topic}
                  </p>
                  <p className="mt-0.5 text-xs text-ink-muted">{entry.note}</p>
                </div>
              </div>

              <span
                className={`shrink-0 pt-0.5 font-mono text-xs font-semibold tracking-tight ${
                  isChecked ? "text-ink-muted" : entry.tagClass
                }`}
              >
                {entry.tag}
              </span>
            </>
          );

          if (entry.locked) {
            return (
              <div
                key={entry.index}
                className="flex w-full items-start justify-between gap-4 bg-paper/60 px-5 py-4 text-left"
              >
                {content}
              </div>
            );
          }

          return (
            <button
              key={entry.index}
              type="button"
              onClick={() => toggleRow(entry.index)}
              aria-pressed={isChecked}
              aria-label={`${isChecked ? "Uncheck" : "Check off"} ${entry.topic}`}
              className="group flex w-full items-start justify-between gap-4 px-5 py-4 text-left transition-colors duration-150 hover:bg-paper focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ink cursor-pointer"
            >
              {content}
            </button>
          );
        })}
      </div>

      {/* Ledger Footer */}
      <div className="flex items-center justify-between border-t border-rule bg-paper px-5 py-3 font-mono text-[11px] text-ink-muted">
        <span>
          {completedCount}/{CHECKABLE_ENTRIES.length} STUDY BLOCKS DONE
        </span>
        <span className="font-medium text-forest">BALANCED</span>
      </div>
    </div>
  );
}
