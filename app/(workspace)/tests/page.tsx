"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  EditorialError,
  EditorialLoading,
  PageHeader,
} from "@/components/EditorialUI";
import { DEFAULT_PRACTICE_PAPER, PracticePaper } from "@/lib/study-types";

const SUBJECT_OPTIONS = ["Mathematics", "Physics", "Chemistry", "Biology", "History"];
const DIFFICULTY_OPTIONS: PracticePaper["difficulty"][] = [
  "Foundational",
  "Standard",
  "Challenge",
];
const COUNT_OPTIONS = [4, 6, 8];

export default function TestsPage() {
  const [subject, setSubject] = useState("Mathematics");
  const [difficulty, setDifficulty] =
    useState<PracticePaper["difficulty"]>("Standard");
  const [questionCount, setQuestionCount] = useState(4);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paper, setPaper] = useState<PracticePaper>(DEFAULT_PRACTICE_PAPER);

  useEffect(() => {
    let active = true;
    fetch("/api/generate-test")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { paper?: PracticePaper } | null) => {
        if (active && data?.paper) {
          setPaper(data.paper);
          setSubject(data.paper.subject);
          setDifficulty(data.paper.difficulty);
        }
      })
      .catch(() => {
        // Keep initial paper if fetch fails
      });
    return () => {
      active = false;
    };
  }, []);

  const handleGenerate = async () => {
    setError(null);
    setIsGenerating(true);

    try {
      const res = await fetch("/api/generate-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, difficulty, questionCount }),
      });

      const data = (await res.json()) as {
        paper?: PracticePaper;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Could not generate practice paper.");
        return;
      }

      if (data.paper) {
        setPaper(data.paper);
      }
    } catch {
      setError("Network error while generating test. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8 print:py-4">
      <div className="print:hidden">
        <PageHeader
          indexLabel="02 / TESTS"
          title="Practice papers."
          subtitle="Generate a clean, printable practice sheet tuned to your weak topics, subject, and difficulty level. Solve on paper, then photograph your answers for grading."
        />

        <section className="mt-8">
          <div className="grid grid-cols-1 divide-y divide-[#DCD8CF] rounded-sm border border-[#1A1A18] bg-[#FAF8F4] md:grid-cols-12 md:divide-x md:divide-y-0">
            <label className="flex flex-col justify-center px-4 py-3 md:col-span-4">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                SUBJECT
              </span>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 bg-transparent text-sm font-medium text-[#1A1A18] focus:outline-none cursor-pointer"
              >
                {SUBJECT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col justify-center px-4 py-3 md:col-span-3">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                DIFFICULTY
              </span>
              <select
                value={difficulty}
                onChange={(e) =>
                  setDifficulty(e.target.value as PracticePaper["difficulty"])
                }
                className="mt-1 bg-transparent text-sm font-medium text-[#1A1A18] focus:outline-none cursor-pointer"
              >
                {DIFFICULTY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col justify-center px-4 py-3 md:col-span-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                QUESTIONS
              </span>
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="mt-1 bg-transparent font-mono text-sm font-medium text-[#1A1A18] focus:outline-none cursor-pointer"
              >
                {COUNT_OPTIONS.map((count) => (
                  <option key={count} value={count}>
                    {count} Qs
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center justify-end p-3 md:col-span-3">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full rounded-[4px] bg-[#1A1A18] px-4 py-2.5 text-sm font-medium text-[#F7F5F0] transition-colors duration-150 hover:bg-[#33332F] disabled:opacity-50 cursor-pointer"
              >
                Generate Paper
              </button>
            </div>
          </div>
        </section>
      </div>

      {error && (
        <div className="mt-6 print:hidden">
          <EditorialError message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {isGenerating && (
        <div className="mt-6 print:hidden">
          <EditorialLoading label="COMPOSING PRACTICE PAPER..." />
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <span className="font-mono text-xs uppercase tracking-wider text-[#5C5A54]">
          EXAM SHEET PREVIEW · ARCHIVAL FORMAT
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-[4px] border border-[#1A1A18] bg-[#FAF8F4] px-4 py-2 text-sm font-medium text-[#1A1A18] transition-colors duration-150 hover:bg-[#1A1A18] hover:text-[#F7F5F0] cursor-pointer"
          >
            Print Sheet
          </button>
          <Link
            href="/grade"
            className="rounded-[4px] bg-[#D94E2A] px-4 py-2 text-sm font-medium text-[#FAF8F4] transition-colors duration-150 hover:bg-[#BF4120]"
          >
            Grade My Answers →
          </Link>
        </div>
      </div>

      <article className="mt-4 rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-6 shadow-[4px_4px_0px_#1A1A18] sm:p-10 print:border-black print:bg-white print:p-0 print:shadow-none">
        <header className="border-b border-[#1A1A18] pb-6 text-center">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#5C5A54]">
            {paper.subject.toUpperCase()} · {paper.difficulty.toUpperCase()} ·{" "}
            {paper.totalMarks} MARKS
          </p>
          <h2 className="mt-2 font-serif text-3xl text-[#1A1A18] sm:text-4xl">
            {paper.title}
          </h2>
          <div className="mt-4 flex flex-wrap justify-center gap-x-8 gap-y-2 font-mono text-xs text-[#5C5A54]">
            <span>NAME: ________________________</span>
            <span>DATE: ______________</span>
          </div>
        </header>

        <ol className="divide-y divide-dashed divide-[#DCD8CF]">
          {paper.questions.map((q) => (
            <li key={q.id} className="py-7">
              <div className="flex items-baseline justify-between gap-4">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono text-sm font-semibold text-[#1A1A18]">
                    {q.number}.
                  </span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                    {q.topicTag}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-xs text-[#5C5A54]">
                  [{q.marks} MARKS]
                </span>
              </div>

              <p className="mt-3 pl-0 text-base leading-relaxed text-[#1A1A18] sm:pl-7">
                {q.prompt}
              </p>

              {q.type === "MCQ" && q.options ? (
                <ul className="mt-4 grid grid-cols-1 gap-2 pl-0 sm:grid-cols-2 sm:pl-7">
                  {q.options.map((opt) => (
                    <li
                      key={opt}
                      className="rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3.5 py-2 text-sm text-[#1A1A18]"
                    >
                      {opt}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-5 space-y-5 pl-0 sm:pl-7" aria-hidden="true">
                  <div className="border-b border-dashed border-[#DCD8CF] pt-4" />
                  <div className="border-b border-dashed border-[#DCD8CF] pt-4" />
                  <div className="border-b border-dashed border-[#DCD8CF] pt-4" />
                </div>
              )}
            </li>
          ))}
        </ol>
      </article>
    </main>
  );
}
