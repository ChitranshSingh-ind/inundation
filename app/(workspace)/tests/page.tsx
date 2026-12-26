"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  EditorialError,
  EditorialLoading,
  PageHeader,
} from "@/components/EditorialUI";
import {
  DEFAULT_PRACTICE_PAPER,
  DifficultyLevel,
  formatDifficultyLabel,
  normalizeDifficulty,
  PracticePaper,
  ScanHistoryItem,
} from "@/lib/study-types";

const SUBJECT_OPTIONS = [
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Computer Science",
  "English",
  "History",
];

const DIFFICULTY_OPTIONS: Array<{ value: DifficultyLevel; label: string }> = [
  { value: "easy", label: "Easy" },
  { value: "medium", label: "Medium" },
  { value: "hard", label: "Hard" },
];

const COUNT_OPTIONS = [4, 6, 8, 10];

function TestsWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlScanId = searchParams.get("scanId") ?? "";

  const [scans, setScans] = useState<ScanHistoryItem[]>([]);
  const [selectedScanId, setSelectedScanId] = useState<string>(urlScanId);
  const [customTopics, setCustomTopics] = useState("");
  const [subject, setSubject] = useState("Mathematics");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("medium");
  const [questionCount, setQuestionCount] = useState(4);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmittingGrade, setIsSubmittingGrade] = useState(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [paper, setPaper] = useState<PracticePaper>(DEFAULT_PRACTICE_PAPER);
  const [isSample, setIsSample] = useState(true);
  const [history, setHistory] = useState<PracticePaper[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/generate-test", { cache: "no-store" }).then(async (r) => {
        if (!r.ok) {
          const body = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Could not load practice tests.");
        }
        return (await r.json()) as {
          paper?: PracticePaper;
          isSample?: boolean;
          history?: PracticePaper[];
        };
      }),
      fetch("/api/analyze", { cache: "no-store" }).then(async (r) => {
        if (!r.ok) {
          const body = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Could not load saved scans.");
        }
        return (await r.json()) as { history?: ScanHistoryItem[] };
      }),
    ])
      .then(([testData, scanData]) => {
        if (!active) return;
        if (scanData?.history && scanData.history.length > 0) {
          setScans(scanData.history);
          if (urlScanId) {
            const matched = scanData.history.find((s) => s.id === urlScanId);
            if (matched) {
              setSelectedScanId(matched.id);
              setSubject(matched.subject);
            } else {
              setSelectedScanId("");
            }
          }
        } else if (urlScanId) {
          setSelectedScanId("");
        }
        if (testData?.history) {
          setHistory(testData.history);
        }
        if (testData?.paper) {
          setPaper(testData.paper);
          setIsSample(Boolean(testData.isSample));
          if (!urlScanId) {
            setSubject(testData.paper.subject);
          }
          setDifficulty(normalizeDifficulty(testData.paper.difficulty));
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? `${err.message} Showing sample paper.`
              : "Could not load saved tests. Showing sample paper."
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, [urlScanId]);

  const handleScanChange = (scanId: string) => {
    setSelectedScanId(scanId);
    const matched = scans.find((s) => s.id === scanId);
    if (matched) {
      setSubject(matched.subject);
    }
  };

  const handleGenerate = async () => {
    setError(null);
    setIsGenerating(true);

    try {
      const payload = {
        ...(selectedScanId ? { scanId: selectedScanId } : {}),
        subject: subject.trim() || "General Studies",
        ...(customTopics.trim() ? { customTopics: customTopics.trim() } : {}),
        difficulty,
        questionCount,
      };

      const res = await fetch("/api/generate-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        paper?: PracticePaper;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Could not generate practice paper.");
        return;
      }

      if (data.paper) {
        setPaper(data.paper);
        setIsSample(false);
        setAnswers({});
        setHistory((prev) => [data.paper!, ...prev]);
      }
    } catch {
      setError("Network error while generating test. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAnswerChange = (questionKey: string, value: string) => {
    setAnswers((prev) => ({ ...prev, [questionKey]: value }));
  };

  const answeredCount = paper.questions.filter((q) =>
    Boolean(answers[q.number]?.trim())
  ).length;

  const handleSubmitForGrading = async () => {
    if (answeredCount === 0) {
      setError("Answer at least one question before submitting for grading.");
      return;
    }

    setError(null);
    setIsSubmittingGrade(true);

    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isSample ? {} : { testId: paper.id }),
          paperTitle: paper.title,
          answers,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        report?: { id?: string };
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Grading failed. Please try again.");
        return;
      }

      if (data.report?.id) {
        router.push(`/grade?attemptId=${encodeURIComponent(data.report.id)}`);
      } else {
        router.push("/grade");
      }
    } catch {
      setError("Network error while submitting answers for grading.");
    } finally {
      setIsSubmittingGrade(false);
    }
  };

  const uploadHandwrittenHref = isSample
    ? "/grade"
    : `/grade?testId=${encodeURIComponent(paper.id)}`;

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8 print:py-4">
      <div className="print:hidden">
        <PageHeader
          indexLabel="02 / TESTS"
          title="Practice papers."
          subtitle="Generate a custom practice paper from any saved scan or custom topics. Answer interactively here and submit straight to Mistral grading, or print the sheet and upload handwritten work."
        />

        <section className="mt-8 rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-5 shadow-[3px_3px_0px_#1A1A18]">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
            <label className="block md:col-span-4">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                SOURCE SCAN (OPTIONAL)
              </span>
              <select
                value={selectedScanId}
                onChange={(e) => handleScanChange(e.target.value)}
                className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none cursor-pointer"
              >
                <option value="">Use custom topics / latest scan</option>
                {scans.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.subject} ({s.topics.length} topics ·{" "}
                    {new Date(s.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                    )
                  </option>
                ))}
              </select>
            </label>

            <label className="block md:col-span-3">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                SUBJECT
              </span>
              <input
                list="inundation-subjects"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Mathematics"
                className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none"
              />
              <datalist id="inundation-subjects">
                {SUBJECT_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} />
                ))}
              </datalist>
            </label>

            <label className="block md:col-span-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                DIFFICULTY
              </span>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm font-medium text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none cursor-pointer"
              >
                {DIFFICULTY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block md:col-span-1">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                COUNT
              </span>
              <select
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
                className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-2 py-2 font-mono text-sm font-medium text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none cursor-pointer"
              >
                {COUNT_OPTIONS.map((count) => (
                  <option key={count} value={count}>
                    {count}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end md:col-span-2">
              <button
                type="button"
                onClick={handleGenerate}
                disabled={isGenerating}
                className="w-full rounded-[4px] bg-[#1A1A18] px-4 py-2 text-sm font-medium text-[#F7F5F0] transition-colors duration-150 hover:bg-[#D94E2A] disabled:opacity-50 cursor-pointer"
              >
                {isGenerating ? "Composing..." : "Generate Test"}
              </button>
            </div>
          </div>

          <label className="mt-4 block">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
              CUSTOM TOPICS / FOCUS (OPTIONAL)
            </span>
            <input
              type="text"
              maxLength={600}
              value={customTopics}
              onChange={(e) => setCustomTopics(e.target.value)}
              placeholder="e.g., Quadratic discriminant cases, velocity-time graphs, word problems"
              className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
            />
          </label>
        </section>
      </div>

      {error && (
        <div className="mt-6 print:hidden">
          <EditorialError message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {isGenerating && (
        <div className="mt-6 print:hidden">
          <EditorialLoading label="MISTRAL COMPOSING PRACTICE PAPER..." />
        </div>
      )}

      {isSubmittingGrade && (
        <div className="mt-6 print:hidden">
          <EditorialLoading label="SUBMITTING & GRADING ANSWERS..." />
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-[#5C5A54]">
            {isSample ? "SAMPLE PAPER PREVIEW" : "INTERACTIVE PRACTICE SHEET"} ·{" "}
            {answeredCount}/{paper.questions.length} ANSWERED
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-[4px] border border-[#1A1A18] bg-[#FAF8F4] px-4 py-2 text-sm font-medium text-[#1A1A18] transition-colors duration-150 hover:bg-[#1A1A18] hover:text-[#F7F5F0] cursor-pointer"
          >
            Print Sheet
          </button>
          <Link
            href={uploadHandwrittenHref}
            className="rounded-[4px] border border-[#DCD8CF] bg-[#FAF8F4] px-4 py-2 text-sm font-medium text-[#1A1A18] transition-colors duration-150 hover:border-[#1A1A18]"
          >
            Upload Handwritten →
          </Link>
          <button
            type="button"
            onClick={handleSubmitForGrading}
            disabled={isSubmittingGrade}
            className="rounded-[4px] bg-[#D94E2A] px-4 py-2 text-sm font-medium text-[#FAF8F4] transition-colors duration-150 hover:bg-[#BF4120] disabled:opacity-50 cursor-pointer"
          >
            {isSubmittingGrade ? "Grading..." : "Submit for Grading →"}
          </button>
        </div>
      </div>

      <article className="mt-4 rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-6 shadow-[4px_4px_0px_#1A1A18] sm:p-10 print:border-black print:bg-white print:p-0 print:shadow-none">
        <header className="border-b border-[#1A1A18] pb-6 text-center">
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#5C5A54]">
            {paper.subject.toUpperCase()} · {formatDifficultyLabel(paper.difficulty).toUpperCase()} ·{" "}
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
          {paper.questions.map((q) => {
            const currentAnswer = answers[q.number] ?? "";
            return (
              <li key={q.id} className="py-7">
                <div className="flex items-baseline justify-between gap-4">
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="font-mono text-sm font-semibold text-[#1A1A18]">
                      {q.number}.
                    </span>
                    <span className="rounded-[2px] border border-[#DCD8CF] px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                      {q.type}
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
                    {q.options.map((opt, optIdx) => {
                      const selected = currentAnswer === opt;
                      return (
                        <li key={`${q.id}-opt-${optIdx}`}>
                          <label
                            className={`flex cursor-pointer items-center gap-3 rounded-[2px] border px-3.5 py-2.5 text-sm transition-colors ${
                              selected
                                ? "border-[#D94E2A] bg-[#FAF8F4] font-medium text-[#1A1A18]"
                                : "border-[#DCD8CF] bg-[#F7F5F0] text-[#1A1A18] hover:border-[#1A1A18]"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`question-${q.id}`}
                              value={opt}
                              checked={selected}
                              onChange={() => handleAnswerChange(q.number, opt)}
                              className="accent-[#D94E2A] print:hidden"
                            />
                            <span>{opt}</span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="mt-4 pl-0 sm:pl-7">
                    <textarea
                      value={currentAnswer}
                      onChange={(e) => handleAnswerChange(q.number, e.target.value)}
                      rows={q.type === "LONG" ? 5 : 3}
                      placeholder={
                        q.type === "LONG"
                          ? "Write your full derivation, explanation, and final answer..."
                          : "Write your working and answer..."
                      }
                      className="w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3.5 py-2.5 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none print:hidden"
                    />
                    <div className="hidden space-y-5 pt-2 print:block" aria-hidden="true">
                      <div className="border-b border-dashed border-[#DCD8CF] pt-4" />
                      <div className="border-b border-dashed border-[#DCD8CF] pt-4" />
                      <div className="border-b border-dashed border-[#DCD8CF] pt-4" />
                      {q.type === "LONG" && (
                        <>
                          <div className="border-b border-dashed border-[#DCD8CF] pt-4" />
                          <div className="border-b border-dashed border-[#DCD8CF] pt-4" />
                        </>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#1A1A18] pt-6 print:hidden">
          <p className="font-mono text-xs text-[#5C5A54]">
            Answer keys stay server-side until submitted for grading.
          </p>
          <button
            type="button"
            onClick={handleSubmitForGrading}
            disabled={isSubmittingGrade}
            className="rounded-[4px] bg-[#D94E2A] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors duration-150 hover:bg-[#BF4120] disabled:opacity-50 cursor-pointer"
          >
            {isSubmittingGrade ? "Grading..." : "Submit Answers for Grading →"}
          </button>
        </div>
      </article>

      {/* Saved Practice Tests History */}
      <section className="mt-14 print:hidden">
        <div className="border-b border-[#DCD8CF] pb-3">
          <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
            ARCHIVE · SAVED IN NEON
          </p>
          <h2 className="mt-1 font-serif text-2xl text-[#1A1A18]">
            Saved Practice Papers
          </h2>
        </div>

        {isLoadingInitial ? (
          <div className="mt-4">
            <EditorialLoading label="LOADING SAVED PAPERS..." />
          </div>
        ) : history.length === 0 ? (
          <p className="mt-4 rounded-sm border border-dashed border-[#DCD8CF] bg-[#FAF8F4] px-5 py-8 text-center font-mono text-xs text-[#5C5A54]">
            NO SAVED PRACTICE PAPERS YET. GENERATE ONE ABOVE TO GET STARTED.
          </p>
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {history.map((item) => {
              const active = !isSample && paper.id === item.id;
              return (
                <li
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 rounded-sm border p-4 transition-colors ${
                    active
                      ? "border-[#1A1A18] bg-[#FAF8F4] shadow-[3px_3px_0px_#1A1A18]"
                      : "border-[#DCD8CF] bg-[#FAF8F4] hover:border-[#1A1A18]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                      <span>
                        {item.subject} · {formatDifficultyLabel(item.difficulty)} ·{" "}
                        {item.totalMarks}m
                      </span>
                      {active && (
                        <span className="font-semibold text-[#D94E2A]">OPEN</span>
                      )}
                    </div>
                    <h3 className="mt-1 font-serif text-xl text-[#1A1A18]">
                      {item.title}
                    </h3>
                    <p className="mt-1 font-mono text-[11px] text-[#5C5A54]">
                      {item.questions.length} questions ·{" "}
                      {new Date(item.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#DCD8CF] pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPaper(item);
                        setIsSample(false);
                        setAnswers({});
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="font-mono text-[11px] font-medium text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A] cursor-pointer"
                    >
                      {active ? "VIEWING NOW" : "OPEN & ATTEMPT"}
                    </button>
                    <Link
                      href={`/grade?testId=${encodeURIComponent(item.id)}`}
                      className="rounded-[4px] border border-[#1A1A18] bg-[#F7F5F0] px-3 py-1 font-mono text-[11px] font-medium text-[#1A1A18] hover:bg-[#1A1A18] hover:text-[#F7F5F0]"
                    >
                      GRADE SHEET →
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}

export default function TestsPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
          <EditorialLoading label="LOADING PRACTICE WORKSPACE..." />
        </main>
      }
    >
      <TestsWorkspace />
    </Suspense>
  );
}
