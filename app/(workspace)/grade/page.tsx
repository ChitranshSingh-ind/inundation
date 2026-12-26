"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  EditorialError,
  EditorialLoading,
  PageHeader,
} from "@/components/EditorialUI";
import { compressImageForUpload, readApiError } from "@/lib/client-image";
import {
  DEFAULT_GRADE_REPORT,
  DEFAULT_PRACTICE_PAPER,
  ErrorType,
  GradeReport,
  PracticePaper,
} from "@/lib/study-types";

const ERROR_TAG_STYLES: Record<ErrorType, string> = {
  "CONCEPT GAP": "border-[#D94E2A] text-[#D94E2A]",
  "CARELESS SLIP": "border-[#B8860B] text-[#B8860B]",
  CORRECT: "border-[#1E4D3B] text-[#1E4D3B]",
};

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 8 * 1024 * 1024;

interface QueuedFile {
  file: File;
  previewUrl: string;
}

function GradeWorkspace() {
  const searchParams = useSearchParams();
  const urlTestId = searchParams.get("testId") ?? "";
  const urlAttemptId = searchParams.get("attemptId") ?? "";

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const answerFilesRef = useRef<QueuedFile[]>([]);
  const [papers, setPapers] = useState<PracticePaper[]>([]);
  const [selectedTestId, setSelectedTestId] = useState<string>(urlTestId);
  const [typedAnswers, setTypedAnswers] = useState<Record<string, string>>({});
  const [answerFiles, setAnswerFiles] = useState<QueuedFile[]>([]);

  const [isGrading, setIsGrading] = useState(false);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [report, setReport] = useState<GradeReport>(DEFAULT_GRADE_REPORT);
  const [history, setHistory] = useState<GradeReport[]>([]);
  const [isSample, setIsSample] = useState(true);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/generate-test", { cache: "no-store" }).then(async (r) => {
        if (!r.ok) {
          const body = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Could not load practice papers.");
        }
        return (await r.json()) as { paper?: PracticePaper; history?: PracticePaper[] };
      }),
      fetch("/api/grade", { cache: "no-store" }).then(async (r) => {
        if (!r.ok) {
          const body = (await r.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error ?? "Could not load grading history.");
        }
        return (await r.json()) as {
          report?: GradeReport;
          history?: GradeReport[];
          isSample?: boolean;
        };
      }),
    ])
      .then(([paperRes, gradeRes]) => {
        if (!active) return;

        if (paperRes?.history && paperRes.history.length > 0) {
          setPapers(paperRes.history);
          if (urlTestId && paperRes.history.some((p) => p.id === urlTestId)) {
            setSelectedTestId(urlTestId);
          } else {
            setSelectedTestId(paperRes.history[0].id);
          }
        } else if (urlTestId) {
          setSelectedTestId("");
        }

        if (gradeRes?.history && gradeRes.history.length > 0) {
          setHistory(gradeRes.history);
          const matchedAttempt = urlAttemptId
            ? gradeRes.history.find((h) => h.id === urlAttemptId)
            : undefined;
          setReport(matchedAttempt ?? gradeRes.history[0]);
          setIsSample(false);
        } else if (gradeRes?.report) {
          setReport(gradeRes.report);
          setIsSample(Boolean(gradeRes.isSample));
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err instanceof Error
              ? `${err.message} Showing sample sheet.`
              : "Could not load grading workspace. Showing sample sheet."
          );
        }
      })
      .finally(() => {
        if (active) setIsLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, [urlAttemptId, urlTestId]);

  useEffect(() => {
    answerFilesRef.current = answerFiles;
  }, [answerFiles]);

  // Revoke remaining object URLs only on unmount so adding/removing batches never breaks active previews.
  useEffect(() => {
    return () => {
      for (const item of answerFilesRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const activePaper =
    papers.find((p) => p.id === selectedTestId) ?? DEFAULT_PRACTICE_PAPER;

  const handleFilesSelected = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    const files = Array.from(incoming);

    for (const file of files) {
      if (!ALLOWED_TYPES.has(file.type)) {
        setError("Only JPEG, PNG, and WebP images are supported.");
        return;
      }
      if (file.size > MAX_BYTES) {
        setError(`"${file.name}" exceeds the 8 MB upload limit.`);
        return;
      }
    }

    const validFiles: QueuedFile[] = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    setError(null);
    setAnswerFiles((prev) => {
      const combined = [...prev, ...validFiles];
      for (const overflow of combined.slice(5)) {
        URL.revokeObjectURL(overflow.previewUrl);
      }
      return combined.slice(0, 5);
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (idxToRemove: number) => {
    setAnswerFiles((prev) => {
      const target = prev[idxToRemove];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idxToRemove);
    });
  };

  const hasTypedAnswers = Object.values(typedAnswers).some(
    (val) => val.trim().length > 0
  );

  const runGrading = async () => {
    if (answerFiles.length === 0 && !hasTypedAnswers) {
      setError(
        "Type your answers below or upload at least one photo of your handwritten sheet."
      );
      return;
    }

    const submittedFiles = answerFiles;
    setError(null);
    setIsGrading(true);

    try {
      let res: Response;
      if (submittedFiles.length > 0) {
        const formData = new FormData();
        if (papers.length > 0 && selectedTestId) {
          formData.append("testId", selectedTestId);
        }
        formData.append("paperTitle", activePaper.title);
        if (hasTypedAnswers) {
          formData.append("answers", JSON.stringify(typedAnswers));
        }
        const preparedFiles = await Promise.all(
          submittedFiles.map((item) => compressImageForUpload(item.file))
        );
        for (const file of preparedFiles) {
          formData.append("files", file);
        }
        res = await fetch("/api/grade", { method: "POST", body: formData });
      } else {
        res = await fetch("/api/grade", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(papers.length > 0 && selectedTestId ? { testId: selectedTestId } : {}),
            paperTitle: activePaper.title,
            answers: typedAnswers,
          }),
        });
      }

      if (!res.ok) {
        setError(await readApiError(res, "Grading failed. Please try again"));
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        report?: GradeReport;
      };

      if (data.report) {
        setReport(data.report);
        setHistory((prev) => [data.report!, ...prev]);
        setIsSample(false);
        setCheckedSteps({});
        const submittedUrls = new Set(submittedFiles.map((item) => item.previewUrl));
        for (const url of submittedUrls) URL.revokeObjectURL(url);
        setAnswerFiles((prev) => prev.filter((item) => !submittedUrls.has(item.previewUrl)));
      }
    } catch {
      setError("Network error while grading answers. Please try again.");
    } finally {
      setIsGrading(false);
    }
  };

  const toggleChecklist = (idx: number) => {
    setCheckedSteps((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const percentScore =
    report.totalScore > 0
      ? Math.round((report.earnedScore / report.totalScore) * 100)
      : 0;

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
      <PageHeader
        indexLabel="03 / GRADE"
        title="Grade & improve."
        subtitle="Select any saved practice paper and either type answers directly or photograph your handwritten solutions. Mistral evaluates against the paper rubric, compares answers side-by-side, and generates an improvement plan."
      />

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Submission Panel */}
        <section className="space-y-6 lg:col-span-5">
          <div className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-5 shadow-[3px_3px_0px_#1A1A18]">
            <label className="block">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                SELECT PRACTICE PAPER
              </span>
              {papers.length === 0 ? (
                <p className="mt-2 rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-xs text-[#5C5A54]">
                  {DEFAULT_PRACTICE_PAPER.title} (sample)
                </p>
              ) : (
                <select
                  value={selectedTestId}
                  onChange={(e) => {
                    setSelectedTestId(e.target.value);
                    setTypedAnswers({});
                  }}
                  className="mt-2 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm font-medium text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none cursor-pointer"
                >
                  {papers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.totalMarks}m)
                    </option>
                  ))}
                </select>
              )}
            </label>

            {/* Typed Answer Inputs */}
            <div className="mt-5 space-y-3 border-t border-dashed border-[#DCD8CF] pt-4">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                TYPED ANSWERS (OPTIONAL IF UPLOADING PHOTO)
              </p>
              <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                {activePaper.questions.map((q) => (
                  <label key={q.id} className="block">
                    <span className="font-mono text-[11px] font-medium text-[#1A1A18]">
                      Q{q.number}{" "}
                      <span className="font-normal text-[#5C5A54]">
                        · {q.type} · {q.marks}m
                      </span>
                    </span>
                    <input
                      type="text"
                      value={typedAnswers[q.number] ?? ""}
                      onChange={(e) =>
                        setTypedAnswers((prev) => ({
                          ...prev,
                          [q.number]: e.target.value,
                        }))
                      }
                      placeholder={
                        q.type === "MCQ"
                          ? "e.g., A"
                          : "Type your final answer or working..."
                      }
                      className="mt-1 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-1.5 text-xs text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
                    />
                  </label>
                ))}
              </div>
            </div>

            {/* Handwritten Sheet Upload */}
            <div className="mt-5 rounded-sm border border-dashed border-[#1A1A18] bg-[#F7F5F0] p-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#5C5A54]">
                HANDWRITTEN ANSWER SHEET · MAX 5 / 8 MB EACH
              </p>
              <p className="mt-1 text-xs text-[#5C5A54]">
                Optional JPEG, PNG, or WebP photos graded with Mistral Vision.
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  onChange={(e) => handleFilesSelected(e.target.files)}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-[4px] border border-[#1A1A18] bg-[#FAF8F4] px-3.5 py-2 text-xs font-medium text-[#1A1A18] transition-colors duration-150 hover:bg-[#1A1A18] hover:text-[#F7F5F0] cursor-pointer"
                >
                  Upload Photos
                </button>
                <button
                  type="button"
                  onClick={runGrading}
                  disabled={isGrading}
                  className="rounded-[4px] bg-[#D94E2A] px-4 py-2 text-xs font-medium text-[#FAF8F4] transition-colors duration-150 hover:bg-[#BF4120] disabled:opacity-50 cursor-pointer"
                >
                  {isGrading ? "Grading..." : "Grade Answers"}
                </button>
              </div>

              {answerFiles.length > 0 && (
                <ul className="mt-3 grid grid-cols-3 gap-2 border-t border-dashed border-[#DCD8CF] pt-3">
                  {answerFiles.map((item, idx) => (
                    <li
                      key={`${item.file.name}-${idx}`}
                      className="overflow-hidden rounded-[2px] border border-[#DCD8CF] bg-[#FAF8F4]"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.previewUrl}
                        alt={item.file.name}
                        className="h-16 w-full object-cover"
                      />
                      <div className="flex items-center justify-between px-1.5 py-1 font-mono text-[9px] text-[#1A1A18]">
                        <span className="truncate">{item.file.name}</span>
                        <button
                          type="button"
                          onClick={() => removeFile(idx)}
                          aria-label={`Remove ${item.file.name}`}
                          className="ml-1 font-bold text-[#5C5A54] hover:text-[#D94E2A] cursor-pointer"
                        >
                          ×
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {error && (
            <div className="space-y-2">
              <EditorialError message={error} onDismiss={() => setError(null)} />
              {(answerFiles.length > 0 || hasTypedAnswers) && !isGrading && (
                <button
                  type="button"
                  onClick={runGrading}
                  className="rounded-[4px] border border-[#1A1A18] bg-[#FAF8F4] px-3 py-1.5 font-mono text-xs text-[#1A1A18] hover:bg-[#1A1A18] hover:text-[#FAF8F4] cursor-pointer"
                >
                  RETRY GRADING
                </button>
              )}
            </div>
          )}

          {isGrading && <EditorialLoading label="MISTRAL EVALUATING ANSWERS..." />}
        </section>

        {/* Feedback Report */}
        <section className="lg:col-span-7">
          <div className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] shadow-[4px_4px_0px_#1A1A18]">
            <div className="flex flex-col justify-between gap-4 border-b border-[#1A1A18] p-6 sm:flex-row sm:items-center">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#5C5A54]">
                  {isSample ? "SAMPLE GRADED SHEET" : "GRADED FEEDBACK SHEET"}
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#1A1A18]">
                  {report.paperTitle}
                </h2>
              </div>

              <div className="inline-flex shrink-0 flex-col items-center justify-center rounded-[2px] border-2 border-[#D94E2A] px-4 py-2 text-center">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#D94E2A]">
                  SCORE · {percentScore}%
                </span>
                <span className="font-mono text-2xl font-semibold tracking-tight text-[#D94E2A]">
                  {report.earnedScore} / {report.totalScore}
                </span>
              </div>
            </div>

            <div className="divide-y divide-dashed divide-[#DCD8CF]">
              {report.breakdown.map((row, idx) => (
                <div key={`${row.number}-${idx}`} className="space-y-3 px-6 py-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-xs font-semibold text-[#1A1A18]">
                        Q{row.number}
                      </span>
                      <span
                        className={`inline-block rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider ${
                          ERROR_TAG_STYLES[row.errorType] ?? ERROR_TAG_STYLES["CONCEPT GAP"]
                        }`}
                      >
                        {row.errorType}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#1A1A18]">
                      {row.earned} / {row.maxMarks} MARKS
                    </span>
                  </div>

                  {row.prompt && (
                    <p className="text-xs font-medium text-[#5C5A54]">{row.prompt}</p>
                  )}

                  {(row.studentAnswer || row.correctAnswer) && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div className="rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] p-2.5">
                        <p className="font-mono text-[9px] uppercase tracking-wider text-[#5C5A54]">
                          YOUR ANSWER
                        </p>
                        <p className="mt-1 text-xs text-[#1A1A18]">
                          {row.studentAnswer || "No answer provided"}
                        </p>
                      </div>
                      <div className="rounded-[2px] border border-[#1E4D3B]/30 bg-[#F7F5F0] p-2.5">
                        <p className="font-mono text-[9px] uppercase tracking-wider text-[#1E4D3B]">
                          EXPECTED / CORRECT
                        </p>
                        <p className="mt-1 text-xs text-[#1A1A18]">
                          {row.correctAnswer || "See teacher feedback"}
                        </p>
                      </div>
                    </div>
                  )}

                  <p className="text-sm leading-relaxed text-[#1A1A18]">
                    {row.feedback}
                  </p>
                </div>
              ))}
            </div>

            <div className="border-t border-[#1A1A18] bg-[#F7F5F0] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#1A1A18]">
                  PRIORITIZED IMPROVEMENT PLAN
                </h3>
                <Link
                  href="/schedule"
                  className="font-mono text-xs text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A]"
                >
                  AUTO-SCHEDULE REVISION →
                </Link>
              </div>

              <ul className="mt-4 space-y-2.5">
                {report.improvementPlan.map((step, idx) => {
                  const done = Boolean(checkedSteps[idx]);
                  return (
                    <li key={idx}>
                      <button
                        type="button"
                        onClick={() => toggleChecklist(idx)}
                        className="flex w-full items-start gap-3 text-left cursor-pointer"
                      >
                        <span className="mt-0.5 font-mono text-xs text-[#5C5A54]">
                          {done ? "[×]" : "[ ]"}
                        </span>
                        <span
                          className={`text-sm leading-relaxed ${
                            done
                              ? "text-[#5C5A54] line-through"
                              : "text-[#1A1A18]"
                          }`}
                        >
                          {step}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </section>
      </div>

      {/* Past Graded Attempts History */}
      <section className="mt-14">
        <div className="border-b border-[#DCD8CF] pb-3">
          <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
            ARCHIVE · SAVED IN NEON
          </p>
          <h2 className="mt-1 font-serif text-2xl text-[#1A1A18]">
            Past Graded Attempts
          </h2>
        </div>

        {isLoadingInitial ? (
          <div className="mt-4">
            <EditorialLoading label="LOADING GRADING HISTORY..." />
          </div>
        ) : history.length === 0 ? (
          <p className="mt-4 rounded-sm border border-dashed border-[#DCD8CF] bg-[#FAF8F4] px-5 py-8 text-center font-mono text-xs text-[#5C5A54]">
            NO GRADED ATTEMPTS YET. SUBMIT ANSWERS ABOVE TO CREATE YOUR FIRST REPORT.
          </p>
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {history.map((item) => {
              const isSelected = !isSample && report.id === item.id;
              const pct =
                item.totalScore > 0
                  ? Math.round((item.earnedScore / item.totalScore) * 100)
                  : 0;
              return (
                <li
                  key={item.id}
                  className={`flex items-center justify-between gap-4 rounded-sm border p-4 transition-colors ${
                    isSelected
                      ? "border-[#1A1A18] bg-[#FAF8F4] shadow-[3px_3px_0px_#1A1A18]"
                      : "border-[#DCD8CF] bg-[#FAF8F4] hover:border-[#1A1A18]"
                  }`}
                >
                  <div className="min-w-0">
                    <h3 className="truncate font-serif text-xl text-[#1A1A18]">
                      {item.paperTitle}
                    </h3>
                    <p className="mt-1 font-mono text-[11px] text-[#5C5A54]">
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleString("en-US", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "Saved"}{" "}
                      · {item.breakdown.length} question(s)
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <span className="font-mono text-sm font-semibold text-[#D94E2A]">
                      {item.earnedScore}/{item.totalScore} ({pct}%)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setReport(item);
                        setIsSample(false);
                        setCheckedSteps({});
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="font-mono text-[10px] font-medium text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A] cursor-pointer"
                    >
                      {isSelected ? "VIEWING" : "OPEN REPORT"}
                    </button>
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

export default function GradePage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
          <EditorialLoading label="LOADING GRADING WORKSPACE..." />
        </main>
      }
    >
      <GradeWorkspace />
    </Suspense>
  );
}
