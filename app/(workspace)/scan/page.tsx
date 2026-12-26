"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  EditorialError,
  EditorialLoading,
  PageHeader,
} from "@/components/EditorialUI";
import { compressImageForUpload, readApiError } from "@/lib/client-image";
import {
  DEFAULT_SCAN_DIFFICULTY,
  DEFAULT_SCAN_FOCUS,
  DEFAULT_SCAN_SUMMARY,
  DEFAULT_SCAN_TOPICS,
  PriorityLevel,
  ScanDifficultyBreakdown,
  ScanHistoryItem,
  ScannedTopic,
} from "@/lib/study-types";

const PRIORITY_STYLES: Record<PriorityLevel, { label: string; color: string }> = {
  HIGH: { label: "P1 / HIGH", color: "text-[#D94E2A]" },
  MED: { label: "P2 / MED", color: "text-[#B8860B]" },
  LOW: { label: "P3 / LOW", color: "text-[#4A5568]" },
};

const DIFFICULTY_BADGE: Record<string, string> = {
  easy: "border-[#1E4D3B]/40 text-[#1E4D3B]",
  medium: "border-[#B8860B]/50 text-[#B8860B]",
  hard: "border-[#D94E2A]/60 text-[#D94E2A]",
};

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 8 * 1024 * 1024;

interface QueuedFile {
  file: File;
  previewUrl: string;
}

export default function ScanPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const queuedFilesRef = useRef<QueuedFile[]>([]);
  const [subjectInput, setSubjectInput] = useState("");
  const [queuedFiles, setQueuedFiles] = useState<QueuedFile[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [history, setHistory] = useState<ScanHistoryItem[]>([]);
  const [activeScanId, setActiveScanId] = useState<string | null>(null);
  const [activeSubject, setActiveSubject] = useState("Mixed Study Set");
  const [summary, setSummary] = useState(DEFAULT_SCAN_SUMMARY);
  const [difficultyBreakdown, setDifficultyBreakdown] =
    useState<ScanDifficultyBreakdown>(DEFAULT_SCAN_DIFFICULTY);
  const [recommendedFocus, setRecommendedFocus] =
    useState<string[]>(DEFAULT_SCAN_FOCUS);
  const [topics, setTopics] = useState<ScannedTopic[]>(DEFAULT_SCAN_TOPICS);
  const [isSample, setIsSample] = useState(true);

  const applyScanToView = (scan: {
    id: string | null;
    subject: string;
    summary: string;
    difficultyBreakdown: ScanDifficultyBreakdown;
    recommendedFocus: string[];
    topics: ScannedTopic[];
  }) => {
    setActiveScanId(scan.id);
    setActiveSubject(scan.subject);
    setSummary(scan.summary);
    setDifficultyBreakdown(scan.difficultyBreakdown);
    setRecommendedFocus(scan.recommendedFocus);
    setTopics(scan.topics);
  };

  useEffect(() => {
    let active = true;
    fetch("/api/analyze", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          if (active) {
            setError(body.error ?? "Could not load saved scans. Showing sample ledger.");
          }
          return null;
        }
        return (await res.json()) as {
          activeScanId?: string | null;
          subject?: string;
          summary?: string;
          difficultyBreakdown?: ScanDifficultyBreakdown;
          recommendedFocus?: string[];
          topics?: ScannedTopic[];
          isSample?: boolean;
          history?: ScanHistoryItem[];
        };
      })
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.history)) {
          setHistory(data.history);
        }
        if (data.topics && data.topics.length > 0) {
          applyScanToView({
            id: data.activeScanId ?? null,
            subject: data.subject ?? "General Studies",
            summary: data.summary ?? DEFAULT_SCAN_SUMMARY,
            difficultyBreakdown:
              data.difficultyBreakdown ?? DEFAULT_SCAN_DIFFICULTY,
            recommendedFocus: data.recommendedFocus ?? DEFAULT_SCAN_FOCUS,
            topics: data.topics,
          });
          setIsSample(Boolean(data.isSample));
        }
      })
      .catch(() => {
        if (active) {
          setError("Network error loading saved scans. Showing sample ledger.");
        }
      })
      .finally(() => {
        if (active) setIsLoadingHistory(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    queuedFilesRef.current = queuedFiles;
  }, [queuedFiles]);

  // Revoke remaining object URLs only on unmount so adding/removing batches never breaks active previews.
  useEffect(() => {
    return () => {
      for (const item of queuedFilesRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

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

    const nextItems: QueuedFile[] = files.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));

    setError(null);
    setQueuedFiles((prev) => {
      const combined = [...prev, ...nextItems];
      const overflow = combined.slice(5);
      for (const item of overflow) URL.revokeObjectURL(item.previewUrl);
      return combined.slice(0, 5);
    });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeFile = (indexToRemove: number) => {
    setQueuedFiles((prev) => {
      const target = prev[indexToRemove];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, idx) => idx !== indexToRemove);
    });
  };

  const runAnalysis = async () => {
    if (queuedFiles.length === 0) {
      setError("Add at least one JPEG, PNG, or WebP photo before analyzing.");
      return;
    }

    const submittedFiles = queuedFiles;
    setError(null);
    setIsAnalyzing(true);

    try {
      const formData = new FormData();
      if (subjectInput.trim()) {
        formData.append("subject", subjectInput.trim());
      }
      const preparedFiles = await Promise.all(
        submittedFiles.map((item) => compressImageForUpload(item.file))
      );
      for (const file of preparedFiles) {
        formData.append("files", file);
      }

      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        setError(await readApiError(res, "Analysis failed. Please try again"));
        return;
      }

      const data = (await res.json().catch(() => ({}))) as {
        scan?: ScanHistoryItem;
      };

      if (data.scan) {
        applyScanToView(data.scan);
        setHistory((prev) => [data.scan!, ...prev]);
        setIsSample(false);
        setSubjectInput("");
        const submittedUrls = new Set(submittedFiles.map((item) => item.previewUrl));
        for (const url of submittedUrls) URL.revokeObjectURL(url);
        setQueuedFiles((prev) => prev.filter((item) => !submittedUrls.has(item.previewUrl)));
      }
    } catch {
      setError("Network error while analyzing papers. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const generateTestHref = activeScanId
    ? `/tests?scanId=${encodeURIComponent(activeScanId)}`
    : "/tests";

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
      <PageHeader
        indexLabel="01 / SCAN"
        title="Scan your papers."
        subtitle="Upload photos of worksheets, syllabi, class notes, or returned tests. Inundation uses Mistral Vision to extract topics, key concepts, difficulty balance, and what to revise first."
      />

      <section className="mt-10">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleFilesSelected(e.dataTransfer.files);
          }}
          className={`rounded-sm border border-dashed p-6 transition-colors duration-150 sm:p-8 ${
            isDragging
              ? "border-[#D94E2A] bg-[#FAF8F4]"
              : "border-[#1A1A18] bg-[#FAF8F4]"
          }`}
        >
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="flex-1">
              <p className="font-mono text-xs uppercase tracking-wider text-[#5C5A54]">
                DRAFTING TRAY · CLEAR LIGHT · FLAT PAGE · MAX 5 SHEETS / 8 MB EACH
              </p>
              <h2 className="mt-2 font-serif text-2xl text-[#1A1A18]">
                Drop worksheet, syllabus, or test photos here
              </h2>
              <p className="mt-1 text-sm text-[#5C5A54]">
                JPEG, PNG, and WebP supported. Add an optional subject or title to label this scan.
              </p>

              <label className="mt-4 block max-w-sm">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                  SUBJECT / TITLE (OPTIONAL)
                </span>
                <input
                  type="text"
                  maxLength={80}
                  value={subjectInput}
                  onChange={(e) => setSubjectInput(e.target.value)}
                  placeholder="e.g., Algebra Unit 4 Quiz or Physics Midterm"
                  className="mt-1.5 w-full rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-2 text-sm text-[#1A1A18] placeholder:text-[#5C5A54]/60 focus:border-[#1A1A18] focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-3">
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
                className="rounded-[4px] border border-[#1A1A18] bg-[#F7F5F0] px-4 py-2.5 text-sm font-medium text-[#1A1A18] transition-colors duration-150 hover:bg-[#1A1A18] hover:text-[#F7F5F0] cursor-pointer"
              >
                Choose Photos
              </button>
              <button
                type="button"
                onClick={runAnalysis}
                disabled={isAnalyzing}
                className="rounded-[4px] bg-[#D94E2A] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors duration-150 hover:bg-[#BF4120] disabled:opacity-50 cursor-pointer"
              >
                {isAnalyzing ? "Analyzing..." : "Analyze Papers"}
              </button>
            </div>
          </div>

          {queuedFiles.length > 0 && (
            <div className="mt-6 border-t border-dashed border-[#DCD8CF] pt-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#5C5A54]">
                QUEUED SHEETS ({queuedFiles.length}/5)
              </p>
              <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {queuedFiles.map((item, idx) => (
                  <li
                    key={`${item.file.name}-${idx}`}
                    className="group relative overflow-hidden rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0]"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.previewUrl}
                      alt={item.file.name}
                      className="h-24 w-full object-cover"
                    />
                    <div className="flex items-center justify-between gap-1 px-2 py-1.5 font-mono text-[10px] text-[#1A1A18]">
                      <span className="truncate">{item.file.name}</span>
                      <button
                        type="button"
                        onClick={() => removeFile(idx)}
                        aria-label={`Remove ${item.file.name}`}
                        className="shrink-0 font-bold text-[#5C5A54] hover:text-[#D94E2A] cursor-pointer"
                      >
                        ×
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {error && (
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <EditorialError message={error} onDismiss={() => setError(null)} />
          </div>
          {queuedFiles.length > 0 && !isAnalyzing && (
            <button
              type="button"
              onClick={runAnalysis}
              className="shrink-0 rounded-[4px] border border-[#1A1A18] bg-[#FAF8F4] px-4 py-2.5 font-mono text-xs font-medium text-[#1A1A18] hover:bg-[#1A1A18] hover:text-[#FAF8F4] cursor-pointer"
            >
              RETRY ANALYSIS
            </button>
          )}
        </div>
      )}

      {isAnalyzing && (
        <div className="mt-6">
          <EditorialLoading label="MISTRAL VISION ANALYZING PAPER..." />
        </div>
      )}

      <section className="mt-12">
        <div className="flex flex-col justify-between gap-4 pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
              {isSample ? "SAMPLE REVISION LEDGER" : `SAVED SCAN · ${activeSubject.toUpperCase()}`}
            </p>
            <h2 className="mt-1 font-serif text-2xl text-[#1A1A18] sm:text-3xl">
              Revision Priority Ledger
            </h2>
          </div>

          <Link
            href={generateTestHref}
            className="inline-flex items-center justify-center rounded-[4px] bg-[#1A1A18] px-4 py-2.5 text-sm font-medium text-[#F7F5F0] transition-colors duration-150 hover:bg-[#33332F]"
          >
            Generate Test from This Scan →
          </Link>
        </div>

        {/* Summary, Difficulty Breakdown & Focus Areas */}
        <div className="mb-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-5 lg:col-span-5">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#5C5A54]">
              EXTRACTED SUMMARY
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#1A1A18]">{summary}</p>
          </div>

          <div className="rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-5 lg:col-span-3">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#5C5A54]">
              DIFFICULTY BREAKDOWN
            </p>
            <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0]">
              <div
                className="bg-[#1E4D3B]"
                style={{ width: `${difficultyBreakdown.easy}%` }}
                title={`Easy ${difficultyBreakdown.easy}%`}
              />
              <div
                className="bg-[#B8860B]"
                style={{ width: `${difficultyBreakdown.medium}%` }}
                title={`Medium ${difficultyBreakdown.medium}%`}
              />
              <div
                className="bg-[#D94E2A]"
                style={{ width: `${difficultyBreakdown.hard}%` }}
                title={`Hard ${difficultyBreakdown.hard}%`}
              />
            </div>
            <div className="mt-3 flex flex-wrap justify-between gap-2 font-mono text-[11px] text-[#5C5A54]">
              <span className="text-[#1E4D3B]">EASY {difficultyBreakdown.easy}%</span>
              <span className="text-[#B8860B]">MED {difficultyBreakdown.medium}%</span>
              <span className="text-[#D94E2A]">HARD {difficultyBreakdown.hard}%</span>
            </div>
          </div>

          <div className="rounded-sm border border-[#DCD8CF] bg-[#FAF8F4] p-5 lg:col-span-4">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#5C5A54]">
              RECOMMENDED FOCUS AREAS
            </p>
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#1A1A18]">
              {recommendedFocus.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <span className="font-mono text-[#D94E2A]">→</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] shadow-[4px_4px_0px_#1A1A18]">
          <div className="hidden grid-cols-12 gap-4 border-b border-[#1A1A18] px-5 py-3 font-mono text-[11px] uppercase tracking-wider text-[#5C5A54] md:grid">
            <span className="col-span-1">NO.</span>
            <span className="col-span-3">TOPIC &amp; KEY CONCEPTS</span>
            <span className="col-span-2">PRIORITY / WEIGHT</span>
            <span className="col-span-3">SPOTTED MISTAKES</span>
            <span className="col-span-3">WHY REVISE FIRST</span>
          </div>

          <div className="divide-y divide-dashed divide-[#DCD8CF]">
            {topics.map((item, idx) => {
              const priorityMeta = PRIORITY_STYLES[item.priority] ?? PRIORITY_STYLES.MED;
              const diff = item.difficulty ?? "medium";
              const weight = item.importance ?? (item.priority === "HIGH" ? 85 : item.priority === "MED" ? 55 : 30);
              return (
                <div
                  key={`${item.id}-${idx}`}
                  className="grid grid-cols-1 gap-3 px-5 py-5 md:grid-cols-12 md:items-start md:gap-4"
                >
                  <div className="flex items-center justify-between md:col-span-1">
                    <span className="font-mono text-xs text-[#5C5A54]">
                      {item.index}
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold md:hidden ${priorityMeta.color}`}
                    >
                      {priorityMeta.label}
                    </span>
                  </div>

                  <div className="md:col-span-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                        {item.subject}
                      </p>
                      <span
                        className={`rounded-[2px] border px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase ${
                          DIFFICULTY_BADGE[diff] ?? DIFFICULTY_BADGE.medium
                        }`}
                      >
                        {diff}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#1A1A18]">
                      {item.topic}
                    </p>
                    {Array.isArray(item.keyPoints) && item.keyPoints.length > 0 && (
                      <ul className="mt-2 space-y-1 text-xs text-[#5C5A54]">
                        {item.keyPoints.map((kp, kpIdx) => (
                          <li key={kpIdx} className="flex items-start gap-1.5">
                            <span className="mt-1 inline-block h-1 w-1 shrink-0 rounded-full bg-[#1A1A18]" />
                            <span>{kp}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="hidden md:col-span-2 md:block">
                    <span
                      className={`font-mono text-xs font-semibold ${priorityMeta.color}`}
                    >
                      {priorityMeta.label}
                    </span>
                    <div className="mt-2">
                      <div className="h-1.5 w-full bg-[#DCD8CF]">
                        <div
                          className="h-full bg-[#1A1A18]"
                          style={{ width: `${Math.min(100, Math.max(8, weight))}%` }}
                        />
                      </div>
                      <p className="mt-1 font-mono text-[10px] text-[#5C5A54]">
                        WEIGHT {weight}%
                      </p>
                    </div>
                  </div>

                  <div className="md:col-span-3">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54] md:hidden">
                      SPOTTED MISTAKES
                    </p>
                    <p className="text-sm text-[#1A1A18]">
                      {item.spottedMistakes}
                    </p>
                  </div>

                  <div className="md:col-span-3">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54] md:hidden">
                      WHY REVISE FIRST
                    </p>
                    <p className="text-sm text-[#5C5A54]">
                      {item.whyReviseFirst}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Saved Scan History */}
      <section className="mt-14">
        <div className="border-b border-[#DCD8CF] pb-3">
          <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
            ARCHIVE · SAVED IN NEON
          </p>
          <h2 className="mt-1 font-serif text-2xl text-[#1A1A18]">
            Previous Paper Scans
          </h2>
        </div>

        {isLoadingHistory ? (
          <div className="mt-4">
            <EditorialLoading label="LOADING SCAN HISTORY..." />
          </div>
        ) : history.length === 0 ? (
          <p className="mt-4 rounded-sm border border-dashed border-[#DCD8CF] bg-[#FAF8F4] px-5 py-8 text-center font-mono text-xs text-[#5C5A54]">
            NO SAVED SCANS YET. UPLOAD YOUR FIRST WORKSHEET ABOVE TO BEGIN YOUR LEDGER.
          </p>
        ) : (
          <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {history.map((item) => {
              const isSelected = activeScanId === item.id;
              return (
                <li
                  key={item.id}
                  className={`flex flex-col justify-between gap-3 rounded-sm border p-4 transition-colors ${
                    isSelected
                      ? "border-[#1A1A18] bg-[#FAF8F4] shadow-[3px_3px_0px_#1A1A18]"
                      : "border-[#DCD8CF] bg-[#FAF8F4] hover:border-[#1A1A18]"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                        {item.topics.length} TOPIC(S) ·{" "}
                        {new Date(item.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                      {isSelected && (
                        <span className="font-mono text-[10px] font-semibold text-[#D94E2A]">
                          VIEWING
                        </span>
                      )}
                    </div>
                    <h3 className="mt-1 font-serif text-xl text-[#1A1A18]">
                      {item.subject}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-[#5C5A54]">
                      {item.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-[#DCD8CF] pt-3">
                    <button
                      type="button"
                      onClick={() => {
                        applyScanToView(item);
                        setIsSample(false);
                      }}
                      className="font-mono text-[11px] font-medium text-[#1A1A18] underline underline-offset-4 hover:text-[#D94E2A] cursor-pointer"
                    >
                      {isSelected ? "CURRENTLY OPEN" : "OPEN SCAN"}
                    </button>
                    <Link
                      href={`/tests?scanId=${encodeURIComponent(item.id)}`}
                      className="rounded-[4px] border border-[#1A1A18] bg-[#F7F5F0] px-3 py-1 font-mono text-[11px] font-medium text-[#1A1A18] hover:bg-[#1A1A18] hover:text-[#F7F5F0]"
                    >
                      GENERATE TEST →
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
