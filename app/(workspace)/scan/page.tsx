"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  EditorialError,
  EditorialLoading,
  PageHeader,
} from "@/components/EditorialUI";
import {
  DEFAULT_SCAN_TOPICS,
  PriorityLevel,
  ScannedTopic,
} from "@/lib/study-types";

const PRIORITY_STYLES: Record<PriorityLevel, { label: string; color: string }> = {
  HIGH: { label: "P1 / HIGH", color: "text-[#D94E2A]" },
  MED: { label: "P2 / MED", color: "text-[#B8860B]" },
  LOW: { label: "P3 / LOW", color: "text-[#4A5568]" },
};

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BYTES = 8 * 1024 * 1024;

export default function ScanPage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [topics, setTopics] = useState<ScannedTopic[]>(DEFAULT_SCAN_TOPICS);
  const [hasAnalyzed, setHasAnalyzed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/analyze")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { topics?: ScannedTopic[] } | null) => {
        if (active && data?.topics && data.topics.length > 0) {
          setTopics(data.topics);
        }
      })
      .catch(() => {
        // Keep initial ledger if fetch fails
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
    setFiles((prev) => [...prev, ...validFiles].slice(0, 5));
  };

  const removeFile = (indexToRemove: number) => {
    setFiles((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const runAnalysis = async () => {
    if (files.length === 0) {
      setError("Add at least one JPEG, PNG, or WebP photo before analyzing.");
      return;
    }

    setError(null);
    setIsAnalyzing(true);

    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append("files", file);
      }

      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const data = (await res.json()) as {
        topics?: ScannedTopic[];
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Analysis failed. Please try again.");
        return;
      }

      if (data.topics && data.topics.length > 0) {
        setTopics(data.topics);
        setHasAnalyzed(true);
      }
    } catch {
      setError("Network error while analyzing papers. Please try again.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16 lg:px-8">
      <PageHeader
        indexLabel="01 / SCAN"
        title="Scan your papers."
        subtitle="Upload photos of worksheets, class notes, or returned tests. Inundation extracts the underlying topics, spots recurring mistakes, and ranks what deserves your focus first."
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
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <p className="font-mono text-xs uppercase tracking-wider text-[#5C5A54]">
                DRAFTING TRAY · CLEAR LIGHT · FLAT PAGE · MAX 8 MB
              </p>
              <h2 className="mt-2 font-serif text-2xl text-[#1A1A18]">
                Drop worksheet or test photos here
              </h2>
              <p className="mt-1 text-sm text-[#5C5A54]">
                Supports camera capture on mobile or up to 5 JPEG, PNG, or WebP
                sheets.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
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
                className="rounded-[4px] border border-[#1A1A18] bg-[#F7F5F0] px-4 py-2.5 text-sm font-medium text-[#1A1A18] transition-colors duration-150 hover:bg-[#1A1A18] hover:text-[#F7F5F0] cursor-pointer"
              >
                Choose Photo
              </button>
              <button
                type="button"
                onClick={runAnalysis}
                disabled={isAnalyzing}
                className="rounded-[4px] bg-[#D94E2A] px-5 py-2.5 text-sm font-medium text-[#FAF8F4] transition-colors duration-150 hover:bg-[#BF4120] disabled:opacity-50 cursor-pointer"
              >
                Analyze Papers
              </button>
            </div>
          </div>

          {files.length > 0 && (
            <div className="mt-6 border-t border-dashed border-[#DCD8CF] pt-4">
              <p className="font-mono text-[11px] uppercase tracking-wider text-[#5C5A54]">
                QUEUED SHEETS ({files.length})
              </p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {files.map((file, idx) => (
                  <li
                    key={`${file.name}-${idx}`}
                    className="inline-flex items-center gap-2 rounded-[2px] border border-[#DCD8CF] bg-[#F7F5F0] px-3 py-1 font-mono text-xs text-[#1A1A18]"
                  >
                    <span className="max-w-[180px] truncate">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      aria-label={`Remove ${file.name}`}
                      className="text-[#5C5A54] hover:text-[#D94E2A] cursor-pointer"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {error && (
        <div className="mt-6">
          <EditorialError message={error} onDismiss={() => setError(null)} />
        </div>
      )}

      {isAnalyzing && (
        <div className="mt-6">
          <EditorialLoading label="ANALYZING PAPER..." />
        </div>
      )}

      <section className="mt-12">
        <div className="flex flex-col justify-between gap-4 pb-4 sm:flex-row sm:items-end">
          <div>
            <p className="font-mono text-xs uppercase tracking-widest text-[#5C5A54]">
              {hasAnalyzed ? "SAVED TO YOUR ACCOUNT" : "REVISION LEDGER"}
            </p>
            <h2 className="mt-1 font-serif text-2xl text-[#1A1A18] sm:text-3xl">
              Revision Priority Ledger
            </h2>
          </div>

          <Link
            href="/tests"
            className="inline-flex items-center justify-center rounded-[4px] bg-[#1A1A18] px-4 py-2.5 text-sm font-medium text-[#F7F5F0] transition-colors duration-150 hover:bg-[#33332F]"
          >
            Generate Test from Weak Topics →
          </Link>
        </div>

        <div className="rounded-sm border border-[#1A1A18] bg-[#FAF8F4] shadow-[4px_4px_0px_#1A1A18]">
          <div className="hidden grid-cols-12 gap-4 border-b border-[#1A1A18] px-5 py-3 font-mono text-[11px] uppercase tracking-wider text-[#5C5A54] md:grid">
            <span className="col-span-1">NO.</span>
            <span className="col-span-3">TOPIC</span>
            <span className="col-span-2">PRIORITY</span>
            <span className="col-span-3">SPOTTED MISTAKES</span>
            <span className="col-span-3">WHY REVISE FIRST</span>
          </div>

          <div className="divide-y divide-dashed divide-[#DCD8CF]">
            {topics.map((item) => {
              const priorityMeta = PRIORITY_STYLES[item.priority];
              return (
                <div
                  key={item.id}
                  className="grid grid-cols-1 gap-3 px-5 py-5 md:grid-cols-12 md:items-baseline md:gap-4"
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
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#5C5A54]">
                      {item.subject}
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#1A1A18]">
                      {item.topic}
                    </p>
                  </div>

                  <div className="hidden md:col-span-2 md:block">
                    <span
                      className={`font-mono text-xs font-semibold ${priorityMeta.color}`}
                    >
                      {priorityMeta.label}
                    </span>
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
    </main>
  );
}
