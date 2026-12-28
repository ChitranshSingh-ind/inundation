"use client";

import { useEffect, useState } from "react";
import { Pencil, Sparkles, Trash2 } from "lucide-react";
import {
  EditorialError,
  EditorialLoading,
  PageHeader,
} from "@/components/EditorialUI";
import {
  DEFAULT_SCHEDULE_BLOCKS,
  SCHEDULE_DAY_LABELS,
  SCHEDULE_DAYS,
  ScheduleBlock,
  ScheduleCategory,
  ScheduleDayOrDaily,
} from "@/lib/study-types";

const CATEGORY_META: Record<
  ScheduleCategory,
  { badge: string; containerClass: string; badgeClass: string; chipClass: string }
> = {
  FIXED: {
    badge: "FIXED",
    containerClass: "border border-rule bg-paper",
    badgeClass: "text-ink-muted",
    chipClass: "border-rule bg-paper text-ink",
  },
  REVISION: {
    badge: "REVISION",
    containerClass:
      "border border-ink border-l-4 border-l-accent bg-surface",
    badgeClass: "text-accent",
    chipClass: "border-ink border-l-2 border-l-accent bg-surface text-ink",
  },
  PROTECTED: {
    badge: "PROTECTED",
    containerClass: "border border-dashed border-forest/50 bg-surface/70",
    badgeClass: "text-forest",
    chipClass: "border-dashed border-forest/60 bg-surface text-forest",
  },
};

const ALL_DAY_OPTIONS: ScheduleDayOrDaily[] = ["DAILY", ...SCHEDULE_DAYS];

export default function SchedulePage() {
  const [blocks, setBlocks] = useState<ScheduleBlock[]>([]);
  const [isSample, setIsSample] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"weekly" | "list">("weekly");

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [dayOfWeek, setDayOfWeek] = useState<ScheduleDayOrDaily>("MON");
  const [startTime, setStartTime] = useState("16:30");
  const [endTime, setEndTime] = useState("17:15");
  const [category, setCategory] = useState<ScheduleCategory>("REVISION");
  const [priority, setPriority] = useState<"P1" | "P2" | "P3">("P1");

  // Auto-generate state
  const [prefStart, setPrefStart] = useState("16:00");
  const [prefEnd, setPrefEnd] = useState("21:30");
  const [sessionsPerWeek, setSessionsPerWeek] = useState(6);
  const [obligationsPrompt, setObligationsPrompt] = useState("");
  const [saveObligationsToTimetable, setSaveObligationsToTimetable] = useState(true);
  const [replaceExistingRevision, setReplaceExistingRevision] = useState(true);

  const [isBusy, setIsBusy] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/schedule", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          if (active) {
            setError(body.error ?? "Could not load your schedule. Showing sample week.");
          }
          return null;
        }
        return (await res.json()) as {
          blocks?: ScheduleBlock[];
          isSample?: boolean;
          obligationsNote?: string;
        };
      })
      .then((data) => {
        if (!active) return;
        if (data?.blocks) {
          setBlocks(data.blocks);
          setIsSample(Boolean(data.isSample));
        } else {
          setBlocks(DEFAULT_SCHEDULE_BLOCKS);
          setIsSample(true);
        }
        if (data?.obligationsNote) {
          setObligationsPrompt(data.obligationsNote);
        }
      })
      .catch(() => {
        if (active) {
          setBlocks(DEFAULT_SCHEDULE_BLOCKS);
          setIsSample(true);
          setError("Network error loading your schedule. Showing sample week.");
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setDetail("");
    setDayOfWeek("MON");
    setStartTime("16:30");
    setEndTime("17:15");
    setCategory("REVISION");
    setPriority("P1");
  };

  const startEdit = (block: ScheduleBlock) => {
    if (isSample) {
      setNotice("Save the sample week first before editing individual sample blocks.");
      return;
    }
    setEditingId(block.id);
    setTitle(block.title);
    setDetail(block.detail);
    setDayOfWeek(
      ALL_DAY_OPTIONS.includes(block.dayOfWeek as ScheduleDayOrDaily)
        ? (block.dayOfWeek as ScheduleDayOrDaily)
        : "DAILY"
    );
    setStartTime(block.startTime);
    setEndTime(block.endTime);
    setCategory(block.category);
    setPriority(block.priority ?? "P2");
    setError(null);
    setNotice(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitBlock = async (e: React.FormEvent) => {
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
    setNotice(null);
    setIsBusy(true);

    try {
      const payload = {
        title: title.trim(),
        detail:
          detail.trim() ||
          (category === "PROTECTED"
            ? "Protected personal or rest time"
            : category === "FIXED"
              ? "Fixed commitment"
              : "Focused revision block"),
        category,
        dayOfWeek,
        startTime,
        endTime,
        priority,
      };

      const res = await fetch("/api/schedule", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingId ? { id: editingId, ...payload } : payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        blocks?: ScheduleBlock[];
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Could not save schedule block.");
        return;
      }

      if (data.blocks) {
        setBlocks(data.blocks);
        setIsSample(false);
      }
      setNotice(editingId ? "Schedule block updated." : "Schedule block added.");
      resetForm();
    } catch {
      setError("Network error while saving schedule block.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleDeleteBlock = async (block: ScheduleBlock) => {
    if (isSample) {
      setNotice("Sample schedule is preview-only. Add a block or save sample week to customize.");
      return;
    }
    setError(null);
    setNotice(null);
    setIsBusy(true);

    try {
      const res = await fetch(
        `/api/schedule?id=${encodeURIComponent(block.id)}`,
        { method: "DELETE" }
      );
      const data = (await res.json().catch(() => ({}))) as {
        blocks?: ScheduleBlock[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not delete schedule block.");
        return;
      }
      if (data.blocks) {
        setBlocks(data.blocks);
        setIsSample(data.blocks.length === 0);
      }
      if (editingId === block.id) resetForm();
      setNotice("Schedule block removed.");
    } catch {
      setError("Network error while deleting block.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleSaveSampleDay = async () => {
    setError(null);
    setNotice(null);
    setIsBusy(true);
    try {
      const res = await fetch("/api/schedule", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blocks: DEFAULT_SCHEDULE_BLOCKS }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        blocks?: ScheduleBlock[];
        error?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Could not save sample week.");
        return;
      }
      if (data.blocks) {
        setBlocks(data.blocks);
        setIsSample(false);
        setNotice("Sample week saved to your account. You can edit or delete any block now.");
      }
    } catch {
      setError("Network error while saving sample week.");
    } finally {
      setIsBusy(false);
    }
  };

  const handleAutoGenerate = async () => {
    if (prefStart >= prefEnd) {
      setError("Preferred study window end time must be after start time.");
      return;
    }
    setError(null);
    setNotice(null);
    setIsGenerating(true);

    try {
      const res = await fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "autoGenerate",
          replaceExistingRevision,
          preferredStartTime: prefStart,
          preferredEndTime: prefEnd,
          sessionsPerWeek,
          obligationsPrompt: obligationsPrompt.trim(),
          saveObligationsToTimetable,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        blocks?: ScheduleBlock[];
        summary?: string;
        respectedNote?: string;
        savedObligationsCount?: number;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Could not auto-generate revision plan.");
        return;
      }

      if (data.blocks) {
        setBlocks(data.blocks);
        setIsSample(false);
      }
      const extras = [
        data.summary ?? "Conflict-free revision plan generated and saved.",
        data.respectedNote ? data.respectedNote : "",
        data.savedObligationsCount
          ? `Added ${data.savedObligationsCount} obligation block(s) to your timetable.`
          : "",
      ].filter(Boolean);
      setNotice(extras.join(" "));
    } catch {
      setError("Network error while generating revision plan.");
    } finally {
      setIsGenerating(false);
    }
  };

  const sortedBlocks = [...blocks].sort((a, b) =>
    a.startTime.localeCompare(b.startTime)
  );

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8 focus:outline-none">
      <PageHeader
        indexLabel="04 / SCHEDULE"
        title="Weekly study ledger."
        subtitle="Organize fixed school classes, protected downtime, and high-priority revision blocks across the week. Auto-generate conflict-free revision slots from your recent scans and graded attempts."
      />

      {/* AI Auto-Generate Revision Plan Banner */}
      <section className="mt-8 rounded-sm border border-ink bg-surface p-5 shadow-[3px_3px_0px_var(--shadow-ink)]">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="flex-1">
            <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-accent">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> SMART PLANNER
            </p>
            <h2 className="mt-1 font-serif text-2xl text-ink">
              Auto-Generate Revision Plan
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              Describe your obligations, energy limits, and weak spots below. The planner builds conflict-free revision slots around your FIXED and PROTECTED time.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                WINDOW START
              </span>
              <input
                type="time"
                value={prefStart}
                onChange={(e) => setPrefStart(e.target.value)}
                className="mt-1 block rounded-[2px] border border-rule bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
              />
            </label>
            <label className="block">
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                WINDOW END
              </span>
              <input
                type="time"
                value={prefEnd}
                onChange={(e) => setPrefEnd(e.target.value)}
                className="mt-1 block rounded-[2px] border border-rule bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
              />
            </label>
            <label className="block">
              <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                SESSIONS
              </span>
              <select
                value={sessionsPerWeek}
                onChange={(e) => setSessionsPerWeek(Number(e.target.value))}
                className="mt-1 block min-w-[96px] whitespace-nowrap rounded-[2px] border border-rule bg-paper px-2.5 py-1.5 font-mono text-xs text-ink"
              >
                {[3, 4, 5, 6, 8, 10].map((n) => (
                  <option key={n} value={n}>
                    {n} / wk
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={handleAutoGenerate}
              disabled={isGenerating || isLoading}
              className="rounded-[4px] bg-accent-btn px-4 py-2 text-xs font-medium text-accent-btn-ink transition-colors hover:bg-accent-btn-hover disabled:opacity-50 cursor-pointer"
            >
              {isGenerating ? "Planning..." : "Auto-Generate Revision Plan"}
            </button>
          </div>
        </div>

        <div className="mt-4 border-t border-dashed border-rule pt-4">
          <label className="block">
            <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
              OBLIGATIONS, ROUTINES &amp; ENERGY CONSTRAINTS
            </span>
            <textarea
              rows={3}
              maxLength={1000}
              value={obligationsPrompt}
              onChange={(e) => setObligationsPrompt(e.target.value)}
              placeholder="e.g., Basketball practice Tue & Thu 17:00-18:30, family dinner daily 19:00-20:00, dentist Wed 16:00-17:00. Keep Sundays light and avoid studying after 21:00."
              className="mt-1.5 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[
              "Sports Tue & Thu 17:00–18:30",
              "Family dinner daily 19:00–20:00",
              "No studying after 21:00",
              "Light review on Sunday",
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() =>
                  setObligationsPrompt((prev) =>
                    prev.trim() ? `${prev.trim().replace(/[.,;]?$/, ".")} ${chip}` : chip
                  )
                }
                className="rounded-[2px] border border-rule bg-paper px-2 py-1 font-mono text-[11px] text-ink-muted transition-colors hover:border-ink hover:text-ink cursor-pointer"
              >
                + {chip}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
          <label className="inline-flex items-center gap-2 font-mono text-[11px] text-ink-muted cursor-pointer">
            <input
              type="checkbox"
              checked={replaceExistingRevision}
              onChange={(e) => setReplaceExistingRevision(e.target.checked)}
              className="accent-accent-btn"
            />
            Replace existing REVISION blocks (keeps FIXED &amp; PROTECTED untouched)
          </label>
          <label className="inline-flex items-center gap-2 font-mono text-[11px] text-ink-muted cursor-pointer">
            <input
              type="checkbox"
              checked={saveObligationsToTimetable}
              onChange={(e) => setSaveObligationsToTimetable(e.target.checked)}
              className="accent-accent-btn"
            />
            Also save timed obligations from prompt to timetable
          </label>
        </div>
      </section>

      {error && (
        <div className="mt-6">
          <EditorialError message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="mt-6 rounded-sm border border-ink bg-surface px-4 py-3 font-mono text-xs text-ink"
        >
          ✓ {notice}
        </div>
      )}

      {(isGenerating || isBusy) && (
        <div className="mt-6">
          <EditorialLoading
            label={
              isGenerating
                ? "BUILDING CONFLICT-FREE REVISION PLAN..."
                : "SAVING TO YOUR LEDGER..."
            }
          />
        </div>
      )}

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Add / Edit Form */}
        <section className="lg:col-span-4">
          <form
            onSubmit={handleSubmitBlock}
            className="rounded-sm border border-ink bg-surface p-5"
          >
            <div className="flex items-center justify-between border-b border-rule pb-3">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-ink">
                {editingId ? "EDIT SCHEDULE BLOCK" : "ADD SCHEDULE BLOCK"}
              </p>
              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="font-mono text-[11px] text-ink-muted underline hover:text-ink cursor-pointer"
                >
                  CANCEL
                </button>
              )}
            </div>

            <div className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    CATEGORY
                  </span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ScheduleCategory)}
                    className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-2.5 py-2 text-xs font-medium text-ink"
                  >
                    <option value="FIXED">FIXED</option>
                    <option value="REVISION">REVISION</option>
                    <option value="PROTECTED">PROTECTED</option>
                  </select>
                </label>

                <label className="block">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    DAY
                  </span>
                  <select
                    value={dayOfWeek}
                    onChange={(e) =>
                      setDayOfWeek(e.target.value as ScheduleDayOrDaily)
                    }
                    className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-2.5 py-2 text-xs font-medium text-ink"
                  >
                    {ALL_DAY_OPTIONS.map((d) => (
                      <option key={d} value={d}>
                        {SCHEDULE_DAY_LABELS[d]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  TITLE
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Algebra Revision or Soccer Practice"
                  className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-sm text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  NOTE (OPTIONAL)
                </span>
                <input
                  type="text"
                  maxLength={240}
                  value={detail}
                  onChange={(e) => setDetail(e.target.value)}
                  placeholder="e.g., Discriminant drills"
                  className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-3 py-2 text-xs text-ink placeholder:text-ink-placeholder focus:border-ink focus:outline-none"
                />
              </label>

              <div className="grid grid-cols-3 gap-2">
                <label className="block">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    START
                  </span>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-2 py-1.5 font-mono text-xs text-ink"
                  />
                </label>

                <label className="block">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    END
                  </span>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-2 py-1.5 font-mono text-xs text-ink"
                  />
                </label>

                <label className="block">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                    PRIORITY
                  </span>
                  <select
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as "P1" | "P2" | "P3")
                    }
                    className="mt-1 w-full rounded-[2px] border border-rule bg-paper px-2 py-1.5 font-mono text-xs text-ink"
                  >
                    <option value="P1">P1</option>
                    <option value="P2">P2</option>
                    <option value="P3">P3</option>
                  </select>
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy || isLoading}
              className="mt-5 w-full rounded-[4px] bg-ink px-4 py-2.5 text-sm font-medium text-paper transition-colors hover:bg-accent-btn disabled:opacity-50 cursor-pointer"
            >
              {editingId ? "Update Block" : "Add to Ledger"}
            </button>
          </form>
        </section>

        {/* Weekly Grid / List Display */}
        <section className="lg:col-span-8">
          <div className="rounded-sm border border-ink bg-surface p-5 shadow-[4px_4px_0px_var(--shadow-ink)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink pb-4">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-ink-muted">
                  {isSample ? "SAMPLE TIMETABLE" : "SAVED"}
                </p>
                <h2 className="mt-0.5 font-serif text-2xl text-ink">
                  Balanced Weekly Schedule
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-[4px] border border-rule bg-paper p-0.5 font-mono text-[11px]">
                  <button
                    type="button"
                    onClick={() => setViewMode("weekly")}
                    className={`rounded-[2px] px-2.5 py-1 cursor-pointer ${
                      viewMode === "weekly"
                        ? "bg-ink text-paper"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    WEEKLY
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("list")}
                    className={`rounded-[2px] px-2.5 py-1 cursor-pointer ${
                      viewMode === "list"
                        ? "bg-ink text-paper"
                        : "text-ink-muted hover:text-ink"
                    }`}
                  >
                    LIST
                  </button>
                </div>

                {isSample && (
                  <button
                    type="button"
                    onClick={handleSaveSampleDay}
                    disabled={isBusy}
                    className="rounded-[4px] border border-ink bg-paper px-2.5 py-1.5 font-mono text-[11px] font-medium text-ink hover:bg-ink hover:text-paper cursor-pointer"
                  >
                    SAVE SAMPLE
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 border-b border-dashed border-rule pb-3 font-mono text-[11px]">
              <span className="text-ink-muted">■ FIXED</span>
              <span className="text-accent">■ REVISION</span>
              <span className="text-forest">□ PROTECTED REST &amp; LIFE</span>
            </div>

            {isLoading ? (
              <div className="mt-5">
                <EditorialLoading label="LOADING YOUR SCHEDULE..." />
              </div>
            ) : viewMode === "weekly" ? (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {SCHEDULE_DAYS.map((day) => {
                  const dayBlocks = sortedBlocks.filter((b) => {
                    const code = (b.dayOfWeek ?? "DAILY").toUpperCase();
                    return code === "DAILY" || code === day;
                  });
                  return (
                    <div
                      key={day}
                      className="rounded-[2px] border border-rule bg-paper/60 p-3"
                    >
                      <div className="flex items-center justify-between border-b border-dashed border-rule pb-2">
                        <span className="font-mono text-xs font-semibold text-ink">
                          {SCHEDULE_DAY_LABELS[day].toUpperCase()}
                        </span>
                        <span className="font-mono text-[11px] text-ink-muted">
                          {dayBlocks.length}
                        </span>
                      </div>

                      {dayBlocks.length === 0 ? (
                        <p className="py-4 text-center font-mono text-[11px] text-ink-muted">
                          OPEN DAY
                        </p>
                      ) : (
                        <ul className="mt-2.5 space-y-2">
                          {dayBlocks.map((block) => {
                            const meta = CATEGORY_META[block.category];
                            return (
                              <li
                                key={`${day}-${block.id}`}
                                className={`rounded-[2px] border px-2.5 py-2 text-xs ${meta.chipClass}`}
                              >
                                <div className="flex items-center justify-between gap-1 font-mono text-[11px] text-ink-muted">
                                  <span>
                                    {block.startTime}–{block.endTime}
                                    {block.dayOfWeek === "DAILY" ? " · DAILY" : ""}
                                  </span>
                                  {!isSample && (
                                    <span className="inline-flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => startEdit(block)}
                                        aria-label={`Edit ${block.title}`}
                                        className="hover:text-accent cursor-pointer"
                                      >
                                        <Pencil className="h-3 w-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteBlock(block)}
                                        aria-label={`Delete ${block.title}`}
                                        className="hover:text-accent cursor-pointer"
                                      >
                                        <Trash2 className="h-3 w-3" />
                                      </button>
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 font-semibold leading-snug">
                                  {block.title}
                                </p>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {sortedBlocks.map((block) => {
                  const meta = CATEGORY_META[block.category];
                  return (
                    <div
                      key={block.id}
                      className={`flex items-start justify-between gap-3 rounded-[2px] px-4 py-3 ${meta.containerClass}`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                          <span className={`font-semibold uppercase ${meta.badgeClass}`}>
                            {meta.badge}
                          </span>
                          <span className="text-ink-muted">
                            {SCHEDULE_DAY_LABELS[
                              (block.dayOfWeek as ScheduleDayOrDaily) ?? "DAILY"
                            ] ?? block.dayOfWeek}{" "}
                            · {block.startTime}–{block.endTime} · {block.priority ?? "P2"}
                          </span>
                        </div>
                        <h3 className="mt-1 text-sm font-semibold text-ink">
                          {block.title}
                        </h3>
                        <p className="mt-0.5 text-xs text-ink-muted">{block.detail}</p>
                      </div>

                      {!isSample && (
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(block)}
                            className="font-mono text-[11px] text-ink-muted hover:text-ink cursor-pointer"
                          >
                            EDIT
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBlock(block)}
                            className="font-mono text-[11px] text-accent hover:underline cursor-pointer"
                          >
                            DELETE
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
