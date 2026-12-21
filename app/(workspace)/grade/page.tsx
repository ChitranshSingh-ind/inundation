"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  EditorialError,
  EditorialLoading,
  PageHeader,
} from "@/components/EditorialUI";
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

export default function GradePage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedTestTitle, setSelectedTestTitle] = useState(
    DEFAULT_PRACTICE_PAPER.title
  );
  const [answerFiles, setAnswerFiles] = useState<File[]>([]);
  const [isGrading, setIsGrading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<GradeReport>(DEFAULT_GRADE_REPORT);
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/generate-test").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/grade").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(
        ([paperRes, gradeRes]: [
          { paper?: PracticePaper } | null,
          { report?: GradeReport } | null,
        ]) => {
          if (!active) return;
          if (paperRes?.paper?.title) {
            setSelectedTestTitle(paperRes.paper.title);
          }
          if (gradeRes?.report) {
            setReport(gradeRes.report);
          }
        }
      )
      .catch(() => {
        // Keep defaults on fetch failure
      });
    return () => {
      active = false;
    };
  }, []);

  const handleFilesSelected = (incoming: FileList | null) => {
    if (!incoming || incoming.length === 0) return;
    const validFiles: File[] = [];

    for (const file of Array.from(incoming)) {
      if (!ALLOWED_TYPES.has(file.type)) {
        setError("Only JPEG, PNG, and WebP images are supported.");
        return;
      }
      if (file.size > MAX_BYTES) {
        setError(`"${file.name}" exceeds the 8 MB upload limit.`);
        return;
      }
      validFiles.push(file);
    }

    setError(null);
    setAnswerFiles((prev) => [...prev, ...validFiles].slice(0, 5));
  };

  const runGrading = async () => {
    if (answerFiles.length === 0) {
      setError("Upload at least one photo of your handwritten answers first.");
      return;
    }

    setError(null);
    setIsGrading(true);

    try {
      const formData = new FormData();
      formData.append("paperTitle", selectedTestTitle);
      for (const file of answerFiles) {
        formData.append("files", file);
      }

      const res = await fetch("/api/grade", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        report?: GradeReport;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Grading failed. Please try again.");
        return;
      }

      if (data.report) {
        setReport(data.report);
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

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
      <PageHeader
        indexLabel="03 / GRADE"
        title="Grade & improve."
        subtitle="Select your practice paper and photograph your handwritten solutions. Inundation scores each question, separates concept gaps from careless slips, and builds a focused next-step checklist."
      />

      <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
        <section className="space-y-6 lg:col-span-5">
          <div className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] p-5">
            <label className="block">
              <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                SELECT PRACTICE PAPER
              </span>
              <select
                value={selectedTestTitle}
                onChange={(e) => setSelectedTestTitle(e.target.value)}
                className="mt-2 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm font-medium text-[#1A1A18] focus:border-[#1A1A18] focus:outline-none cursor-pointer"
              >
                <option value={selectedTestTitle}>{selectedTestTitle}</option>
                <option value="Physics — Kinematics Graphs (Standard)">
                  Physics — Kinematics Graphs (Standard)
                </option>
                <option value="Chemistry — Redox Reactions (Foundational)">
                  Chemistry — Redox Reactions (Foundational)
                </option>
              </select>
            </label>

            <div className="mt-5 rounded-sm border border-dashed border-[#1A1A18] bg-[#F7F5F0] p-5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#5C5A54]">
                HANDWRITTEN ANSWER SHEET · MAX 8 MB
              </p>
              <p className="mt-2 text-sm text-[#1A1A18]">
                Upload one or more JPEG, PNG, or WebP photos of your written work.
              </p>

              <div className="mt-4 flex flex-wrap gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  multiple
                  onChange={(e) => handleFilesSelected(e.target.files)}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-[4px] border border-[#1A1A18] bg-[#FAF8F4] px-3.5 py-2 text-xs font-medium text-[#1A1A18] transition-colors duration-150 hover:bg-[#1A1A18] hover:text-[#F7F5F0] cursor-pointer"
                >
                  Upload Answer Photo
                </button>
                <button
                  type="button"
                  onClick={runGrading}
                  disabled={isGrading}
                  className="rounded-[4px] bg-[#D94E2A] px-4 py-2 text-xs font-medium text-[#FAF8F4] transition-colors duration-150 hover:bg-[#BF4120] disabled:opacity-50 cursor-pointer"
                >
                  Grade Answers
                </button>
              </div>

              {answerFiles.length > 0 && (
                <ul className="mt-4 space-y-1.5 border-t border-dashed border-[#DCD8CF] pt-3">
                  {answerFiles.map((file, idx) => (
                    <li
                      key={`${file.name}-${idx}`}
                      className="flex items-center justify-between font-mono text-xs text-[#1A1A18]"
                    >
                      <span className="truncate">{file.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setAnswerFiles((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="ml-2 text-[#5C5A54] hover:text-[#D94E2A] cursor-pointer"
                      >
                        REMOVE
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {error && (
            <EditorialError message={error} onDismiss={() => setError(null)} />
          )}

          {isGrading && <EditorialLoading label="GRADING HANDWRITING..." />}
        </section>

        <section className="lg:col-span-7">
          <div className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] shadow-[4px_4px_0px_#1A1A18]">
            <div className="flex flex-col justify-between gap-4 border-b border-[#1A1A18] p-6 sm:flex-row sm:items-center">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#5C5A54]">
                  GRADED FEEDBACK SHEET
                </p>
                <h2 className="mt-1 font-serif text-2xl text-[#1A1A18]">
                  {report.paperTitle}
                </h2>
              </div>

              <div className="inline-flex shrink-0 flex-col items-center justify-center rounded-[2px] border-2 border-[#D94E2A] px-4 py-2 text-center">
                <span className="font-mono text-[10px] uppercase tracking-widest text-[#D94E2A]">
                  SCORE
                </span>
                <span className="font-mono text-2xl font-semibold tracking-tight text-[#D94E2A]">
                  {report.earnedScore} / {report.totalScore}
                </span>
              </div>
            </div>

            <div className="divide-y divide-dashed divide-[#DCD8CF]">
              {report.breakdown.map((row) => (
                <div
                  key={row.number}
                  className="grid grid-cols-1 gap-3 px-6 py-4 sm:grid-cols-12 sm:items-baseline sm:gap-4"
                >
                  <div className="flex items-center justify-between sm:col-span-2">
                    <span className="font-mono text-xs font-semibold text-[#1A1A18]">
                      Q{row.number}
                    </span>
                    <span className="font-mono text-xs text-[#5C5A54]">
                      {row.earned}/{row.maxMarks}
                    </span>
                  </div>

                  <div className="sm:col-span-3">
                    <span
                      className={`inline-block rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-semibold tracking-wider ${
                        ERROR_TAG_STYLES[row.errorType]
                      }`}
                    >
                      {row.errorType}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-[#1A1A18] sm:col-span-7">
                    {row.feedback}
                  </p>
                </div>
              ))}
            </div>

            <div className="border-t border-[#1A1A18] bg-[#F7F5F0] p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-[#1A1A18]">
                  NEXT-STEP IMPROVEMENT PLAN
                </h3>
                <Link
                  href="/schedule"
                  className="font-mono text-xs text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A]"
                >
                  ADD TO DAILY SCHEDULE →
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
    </main>
  );
}
