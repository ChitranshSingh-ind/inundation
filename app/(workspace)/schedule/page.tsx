"use client";

import { useEffect, useState } from "react";
import {
  EditorialError,
  EditorialLoading,
  PageHeader,
} from "@/components/EditorialUI";
import {
  DEFAULT_SCHEDULE_BLOCKS,
  ScheduleBlock,
  ScheduleCategory,
} from "@/lib/study-types";

const CATEGORY_META: Record<
  ScheduleCategory,
  { badge: string; containerClass: string; badgeClass: string }
> = {
  FIXED: {
    badge: "FIXED",
    containerClass: "border border-[#DCD8CF] bg-[#F7F5F0]",
    badgeClass: "text-[#5C5A54]",
  },
  REVISION: {
    badge: "REVISION",
    containerClass:
      "border border-[#1A1A18] border-l-4 border-l-[#D94E2A] bg-[#FAF8F4]",
    badgeClass: "text-[#D94E2A]",
  },
  PROTECTED: {
    badge: "PROTECTED",
    containerClass: "border border-dashed border-[#1E4D3B]/50 bg-[#FAF8F4]/70",
    badgeClass: "text-[#1E4D3B]",
  },
};

export default function SchedulePage() {
  const [blocks, setBlocks] = useState<ScheduleBlock[]>(DEFAULT_SCHEDULE_BLOCKS);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [startTime, setStartTime] = useState("19:00");
  const [endTime, setEndTime] = useState("19:45");
  const [category, setCategory] = useState<ScheduleCategory>("REVISION");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/schedule")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { blocks?: ScheduleBlock[] } | null) => {
        if (active && data?.blocks && data.blocks.length > 0) {
          setBlocks(data.blocks);
        }
      })
      .catch(() => {
        // Keep initial schedule if fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

  const persistBlocks = async (next: ScheduleBlock[]) => {
    const sorted = [...next].sort((a, b) =>
      a.startTime.localeCompare(b.startTime)
    );
    setBlocks(sorted);
    setIsSaving(true);

    try {
      const res = await fetch("/api/schedule", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blocks: sorted }),
      });

      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Could not save schedule to your account.");
      }
    } catch {
      setError("Network error while saving schedule.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Enter a class, obligation, or study block title.");
      return;
    }
    if (startTime >= endTime) {
      setError("End time must be after start time.");
      return;
    }

    setError(null);
    const newBlock: ScheduleBlock = {
      id: `blk-${Date.now()}`,
      startTime,
      endTime,
      title: title.trim(),
      detail:
        detail.trim() ||
        (category === "PROTECTED"
          ? "Protected personal or community time"
          : category === "FIXED"
            ? "Fixed commitment"
            : "Focused revision block"),
      category,
    };

    setTitle("");
    setDetail("");
    await persistBlocks([...blocks, newBlock]);
  };

  const removeBlock = async (id: string) => {
    await persistBlocks(blocks.filter((b) => b.id !== id));
  };

  const handleResetDefault = async () => {
    setError(null);
    await persistBlocks(DEFAULT_SCHEDULE_BLOCKS);
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
      <PageHeader
        indexLabel="04 / SCHEDULE"
        title="Daily study ledger."
        subtitle="Combine fixed school classes, clubs, chores, and rest with high-priority revision blocks. Inundation keeps protected downtime intact so your day stays realistic."
      />

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <section className="space-y-6 lg:col-span-5">
          <form
            onSubmit={handleAddBlock}
            className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-6"
          >
            <div className="border-b border-[#DCD8CF] pb-3">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#5C5A54]">
                ADD TIMETABLE OR OBLIGATION
              </p>
            </div>

            <div className="mt-4 space-y-4">
              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                  BLOCK TYPE
                </span>
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ScheduleCategory)
                  }
                  className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm font-medium text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none cursor-pointer"
                >
                  <option value="FIXED">FIXED — Class, Sport, or Chore</option>
                  <option value="REVISION">
                    REVISION — High-Priority Study Block
                  </option>
                  <option value="PROTECTED">
                    PROTECTED — Rest, Family, or Club Time
                  </option>
                </select>
              </label>

              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                  TITLE
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Soccer Practice or Algebra Review"
                  className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                  NOTE (OPTIONAL)
                </span>
                <input
                  type="text"
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  placeholder="e.g., P1 Quadratic factoring or community volunteering"
                  className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                    START
                  </span>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 font-mono text-sm text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                    END
                  </span>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 font-mono text-sm text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isSaving}
                className="rounded-[4px] bg-[#1A1A18] px-4 py-2.5 text-sm font-medium text-[#F7F5F0] transition-colors duration-150 hover:bg-[#33332F] disabled:opacity-50 cursor-pointer"
              >
                Add to Ledger
              </button>
              <button
                type="button"
                onClick={() => persistBlocks(blocks)}
                disabled={isSaving}
                className="rounded-[4px] bg-[#D94E2A] px-4 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors duration-150 hover:bg-[#BF4120] disabled:opacity-50 cursor-pointer"
              >
                Sort &amp; Save Day
              </button>
            </div>
          </form>

          {error && (
            <EditorialError message={error} onDismiss={() => setError(null)} />
          )}

          {isSaving && <EditorialLoading label="SAVING DAILY LEDGER..." />}
        </section>

        <section className="lg:col-span-7">
          <div className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-6 shadow-[4px_4px_0px_#1A1A18]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1A1A18] pb-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#5C5A54]">
                  CHRONOLOGICAL TIMELINE
                </p>
                <h2 className="mt-0.5 font-serif text-2xl text-[#1A1A18]">
                  Today&apos;s Balanced Plan
                </h2>
              </div>

              <button
                type="button"
                onClick={handleResetDefault}
                className="font-mono text-[11px] text-[#5C5A54] underline underline-offset-4 hover:text-[#1A1A18] cursor-pointer"
              >
                RESET SAMPLE DAY
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-b border-dashed border-[#DCD8CF] pb-4 font-mono text-[11px]">
              <span className="text-[#5C5A54]">■ FIXED</span>
              <span className="text-[#D94E2A]">■ REVISION</span>
              <span className="text-[#1E4D3B]">□ PROTECTED REST &amp; LIFE</span>
            </div>

            <div className="mt-5 space-y-3">
              {blocks.map((block) => {
                const meta = CATEGORY_META[block.category];
                return (
                  <div
                    key={block.id}
                    className="grid grid-cols-1 gap-2 sm:grid-cols-12 sm:items-stretch sm:gap-4"
                  >
                    <div className="flex items-baseline gap-2 pt-1 sm:col-span-3 sm:flex-col sm:gap-0">
                      <span className="font-mono text-sm font-semibold text-[#1A1A18]">
                        {block.startTime}
                      </span>
                      <span className="font-mono text-[11px] text-[#5C5A54]">
                        to {block.endTime}
                      </span>
                    </div>

                    <div
                      className={`flex items-start justify-between gap-3 rounded-[2px] px-4 py-3 sm:col-span-9 ${meta.containerClass}`}
                    >
                      <div>
                        <span
                          className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${meta.badgeClass}`}
                        >
                          {meta.badge}
                        </span>
                        <h3 className="mt-0.5 text-sm font-semibold text-[#1A1A18]">
                          {block.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-[#5C5A54]">
                          {block.detail}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeBlock(block.id)}
                        aria-label={`Remove ${block.title}`}
                        className="shrink-0 font-mono text-[11px] text-[#5C5A54] hover:text-[#D94E2A] cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
