import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type {
  GradedQuestionResult,
  ScanDifficultyBreakdown,
  ScannedTopic,
} from "@/lib/study-types";

export interface WeakTopicMemory {
  subject: string;
  topic: string;
  count: number;
  lastSeen: string;
  lastMistake: string;
}

export interface StrongTopicMemory {
  subject: string;
  topic: string;
  count: number;
  lastSeen: string;
}

export interface MistakePatternMemory {
  pattern: string;
  count: number;
  lastSeen: string;
}

export interface TeacherStyleMemory {
  difficultyTotals: { easy: number; medium: number; hard: number };
  recurringTopics: string[];
  questionHabits: string[];
  markPatterns: string[];
  papersAnalyzed: number;
  lastUpdated: string | null;
}

export interface StudentProfileDTO {
  gradeLevel: string;
  curriculum: string;
  targetExam: string;
  studyGoal: string;
  obligationsNote: string;
  weakTopics: WeakTopicMemory[];
  strongTopics: StrongTopicMemory[];
  mistakePatterns: MistakePatternMemory[];
  teacherStyle: TeacherStyleMemory;
  totalScansAnalyzed: number;
  totalTestsTaken: number;
  updatedAt: string | null;
}

const DEFAULT_TEACHER_STYLE: TeacherStyleMemory = {
  difficultyTotals: { easy: 0, medium: 0, hard: 0 },
  recurringTopics: [],
  questionHabits: [],
  markPatterns: [],
  papersAnalyzed: 0,
  lastUpdated: null,
};

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function asTeacherStyle(value: unknown): TeacherStyleMemory {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ...DEFAULT_TEACHER_STYLE, difficultyTotals: { easy: 0, medium: 0, hard: 0 } };
  }
  const raw = value as Partial<TeacherStyleMemory>;
  const dt = raw.difficultyTotals;
  return {
    difficultyTotals: {
      easy: typeof dt?.easy === "number" ? dt.easy : 0,
      medium: typeof dt?.medium === "number" ? dt.medium : 0,
      hard: typeof dt?.hard === "number" ? dt.hard : 0,
    },
    recurringTopics: asArray<string>(raw.recurringTopics).slice(0, 12),
    questionHabits: asArray<string>(raw.questionHabits).slice(0, 10),
    markPatterns: asArray<string>(raw.markPatterns).slice(0, 8),
    papersAnalyzed: typeof raw.papersAnalyzed === "number" ? raw.papersAnalyzed : 0,
    lastUpdated: typeof raw.lastUpdated === "string" ? raw.lastUpdated : null,
  };
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function dedupeStrings(existing: string[], incoming: string[], maxItems: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  // Keep newest items first so recent habits stay prioritized
  for (const item of [...incoming, ...existing]) {
    const clean = item.trim();
    if (!clean) continue;
    const key = normalizeKey(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean.slice(0, 180));
    if (out.length >= maxItems) break;
  }
  return out;
}

function toDTO(row: {
  gradeLevel: string;
  curriculum: string;
  targetExam: string;
  studyGoal: string;
  obligationsNote: string;
  weakTopics: unknown;
  strongTopics: unknown;
  mistakePatterns: unknown;
  teacherStyle: unknown;
  totalScansAnalyzed: number;
  totalTestsTaken: number;
  updatedAt: Date;
}): StudentProfileDTO {
  return {
    gradeLevel: row.gradeLevel,
    curriculum: row.curriculum,
    targetExam: row.targetExam,
    studyGoal: row.studyGoal,
    obligationsNote: row.obligationsNote,
    weakTopics: asArray<WeakTopicMemory>(row.weakTopics).slice(0, 20),
    strongTopics: asArray<StrongTopicMemory>(row.strongTopics).slice(0, 16),
    mistakePatterns: asArray<MistakePatternMemory>(row.mistakePatterns).slice(0, 12),
    teacherStyle: asTeacherStyle(row.teacherStyle),
    totalScansAnalyzed: row.totalScansAnalyzed,
    totalTestsTaken: row.totalTestsTaken,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getOrCreateStudentProfile(userId: string): Promise<StudentProfileDTO> {
  const row = await prisma.studentProfile.upsert({
    where: { userId },
    create: {
      userId,
      weakTopics: [] as unknown as Prisma.InputJsonValue,
      strongTopics: [] as unknown as Prisma.InputJsonValue,
      mistakePatterns: [] as unknown as Prisma.InputJsonValue,
      teacherStyle: DEFAULT_TEACHER_STYLE as unknown as Prisma.InputJsonValue,
    },
    update: {},
  });
  return toDTO(row);
}

export async function updateStudentProfileFields(
  userId: string,
  fields: {
    gradeLevel?: string;
    curriculum?: string;
    targetExam?: string;
    studyGoal?: string;
    obligationsNote?: string;
  }
): Promise<StudentProfileDTO> {
  const data: {
    gradeLevel?: string;
    curriculum?: string;
    targetExam?: string;
    studyGoal?: string;
    obligationsNote?: string;
  } = {};
  if (typeof fields.gradeLevel === "string") data.gradeLevel = fields.gradeLevel.trim().slice(0, 60);
  if (typeof fields.curriculum === "string") data.curriculum = fields.curriculum.trim().slice(0, 60);
  if (typeof fields.targetExam === "string") data.targetExam = fields.targetExam.trim().slice(0, 120);
  if (typeof fields.studyGoal === "string") data.studyGoal = fields.studyGoal.trim().slice(0, 500);
  if (typeof fields.obligationsNote === "string") {
    data.obligationsNote = fields.obligationsNote.trim().slice(0, 1000);
  }

  const row = await prisma.studentProfile.upsert({
    where: { userId },
    create: {
      userId,
      ...data,
      weakTopics: [] as unknown as Prisma.InputJsonValue,
      strongTopics: [] as unknown as Prisma.InputJsonValue,
      mistakePatterns: [] as unknown as Prisma.InputJsonValue,
      teacherStyle: DEFAULT_TEACHER_STYLE as unknown as Prisma.InputJsonValue,
    },
    update: data,
  });
  return toDTO(row);
}

export async function resetStudentMemory(userId: string): Promise<StudentProfileDTO> {
  const row = await prisma.studentProfile.upsert({
    where: { userId },
    create: {
      userId,
      weakTopics: [] as unknown as Prisma.InputJsonValue,
      strongTopics: [] as unknown as Prisma.InputJsonValue,
      mistakePatterns: [] as unknown as Prisma.InputJsonValue,
      teacherStyle: DEFAULT_TEACHER_STYLE as unknown as Prisma.InputJsonValue,
      totalScansAnalyzed: 0,
      totalTestsTaken: 0,
    },
    update: {
      weakTopics: [] as unknown as Prisma.InputJsonValue,
      strongTopics: [] as unknown as Prisma.InputJsonValue,
      mistakePatterns: [] as unknown as Prisma.InputJsonValue,
      teacherStyle: DEFAULT_TEACHER_STYLE as unknown as Prisma.InputJsonValue,
      totalScansAnalyzed: 0,
      totalTestsTaken: 0,
    },
  });
  return toDTO(row);
}

/** Learns student gaps, strengths, and teacher/test-maker habits from each uploaded scan. */
export async function recordScanInMemory(input: {
  userId: string;
  subject: string;
  topics: ScannedTopic[];
  difficultyBreakdown: ScanDifficultyBreakdown;
  testMakerHabits?: string[];
  markPatterns?: string[];
}): Promise<void> {
  const current = await getOrCreateStudentProfile(input.userId);
  const nowIso = new Date().toISOString();

  const weakMap = new Map<string, WeakTopicMemory>(
    current.weakTopics.map((item) => [normalizeKey(`${item.subject}:${item.topic}`), { ...item }])
  );
  const strongMap = new Map<string, StrongTopicMemory>(
    current.strongTopics.map((item) => [normalizeKey(`${item.subject}:${item.topic}`), { ...item }])
  );

  const recurringCandidates: string[] = [];

  for (const t of input.topics) {
    const subj = t.subject || input.subject;
    const key = normalizeKey(`${subj}:${t.topic}`);
    recurringCandidates.push(t.topic);

    const noMistake = /no mistake|correct|strong|mastered|none\b/i.test(t.spottedMistakes);
    if (t.priority === "HIGH" || (t.priority === "MED" && !noMistake)) {
      const existing = weakMap.get(key);
      weakMap.set(key, {
        subject: subj,
        topic: t.topic,
        count: (existing?.count ?? 0) + 1,
        lastSeen: nowIso,
        lastMistake: t.spottedMistakes.slice(0, 220),
      });
    } else if (t.priority === "LOW" || noMistake) {
      const existing = strongMap.get(key);
      strongMap.set(key, {
        subject: subj,
        topic: t.topic,
        count: (existing?.count ?? 0) + 1,
        lastSeen: nowIso,
      });
    }
  }

  const nextWeak = [...weakMap.values()]
    .sort((a, b) => b.count - a.count || b.lastSeen.localeCompare(a.lastSeen))
    .slice(0, 20);
  const nextStrong = [...strongMap.values()]
    .sort((a, b) => b.count - a.count || b.lastSeen.localeCompare(a.lastSeen))
    .slice(0, 16);

  const prevStyle = current.teacherStyle;
  const nextStyle: TeacherStyleMemory = {
    difficultyTotals: {
      easy: prevStyle.difficultyTotals.easy + Math.round(input.difficultyBreakdown.easy),
      medium: prevStyle.difficultyTotals.medium + Math.round(input.difficultyBreakdown.medium),
      hard: prevStyle.difficultyTotals.hard + Math.round(input.difficultyBreakdown.hard),
    },
    recurringTopics: dedupeStrings(prevStyle.recurringTopics, recurringCandidates, 12),
    questionHabits: dedupeStrings(prevStyle.questionHabits, input.testMakerHabits ?? [], 10),
    markPatterns: dedupeStrings(prevStyle.markPatterns, input.markPatterns ?? [], 8),
    papersAnalyzed: prevStyle.papersAnalyzed + 1,
    lastUpdated: nowIso,
  };

  await prisma.studentProfile.update({
    where: { userId: input.userId },
    data: {
      weakTopics: nextWeak as unknown as Prisma.InputJsonValue,
      strongTopics: nextStrong as unknown as Prisma.InputJsonValue,
      teacherStyle: nextStyle as unknown as Prisma.InputJsonValue,
      totalScansAnalyzed: { increment: 1 },
    },
  });
}

/** Learns student mastery shifts and recurring error patterns from every graded test. */
export async function recordGradeInMemory(input: {
  userId: string;
  paperTitle: string;
  subject: string;
  breakdown: GradedQuestionResult[];
  improvementPlan: string[];
}): Promise<void> {
  const current = await getOrCreateStudentProfile(input.userId);
  const nowIso = new Date().toISOString();

  const patternMap = new Map<string, MistakePatternMemory>(
    current.mistakePatterns.map((m) => [normalizeKey(m.pattern), { ...m }])
  );
  const strongMap = new Map<string, StrongTopicMemory>(
    current.strongTopics.map((s) => [normalizeKey(`${s.subject}:${s.topic}`), { ...s }])
  );

  for (const row of input.breakdown) {
    if (row.errorType === "CORRECT") {
      const label = row.prompt?.slice(0, 60).trim() || `${input.paperTitle} Q${row.number}`;
      const key = normalizeKey(`${input.subject}:${label}`);
      const existing = strongMap.get(key);
      if (existing) {
        existing.count += 1;
        existing.lastSeen = nowIso;
      }
      continue;
    }

    const patternLabel =
      row.errorType === "CARELESS SLIP"
        ? "Careless arithmetic/sign slips"
        : `Concept gap in ${input.subject}`;
    const key = normalizeKey(patternLabel);
    const existing = patternMap.get(key);
    patternMap.set(key, {
      pattern: patternLabel,
      count: (existing?.count ?? 0) + 1,
      lastSeen: nowIso,
    });
  }

  for (const item of input.improvementPlan.slice(0, 3)) {
    const clean = item.trim().slice(0, 140);
    if (!clean) continue;
    const key = normalizeKey(clean);
    const existing = patternMap.get(key);
    patternMap.set(key, {
      pattern: clean,
      count: (existing?.count ?? 0) + 1,
      lastSeen: nowIso,
    });
  }

  const nextPatterns = [...patternMap.values()]
    .sort((a, b) => b.count - a.count || b.lastSeen.localeCompare(a.lastSeen))
    .slice(0, 12);

  await prisma.studentProfile.update({
    where: { userId: input.userId },
    data: {
      mistakePatterns: nextPatterns as unknown as Prisma.InputJsonValue,
      strongTopics: [...strongMap.values()].slice(0, 16) as unknown as Prisma.InputJsonValue,
      totalTestsTaken: { increment: 1 },
    },
  });
}

/** Formats persistent student profile + learned test-maker habits into compact AI prompt context. */
export function formatMemoryForPrompt(profile: StudentProfileDTO): string {
  const lines: string[] = [];

  const profileBits = [
    profile.gradeLevel ? `Grade: ${profile.gradeLevel}` : "",
    profile.curriculum ? `Curriculum/Board: ${profile.curriculum}` : "",
    profile.targetExam ? `Target Exam: ${profile.targetExam}` : "",
    profile.studyGoal ? `Student Goal: ${profile.studyGoal}` : "",
  ].filter(Boolean);

  if (profileBits.length > 0) {
    lines.push(`Student Profile: ${profileBits.join(" | ")}`);
  }

  if (profile.weakTopics.length > 0) {
    lines.push(
      `Recurring Weak Topics (seen across ${profile.totalScansAnalyzed} scan(s)): ` +
        profile.weakTopics
          .slice(0, 6)
          .map((w) => `${w.subject} — ${w.topic} (×${w.count}; last issue: ${w.lastMistake})`)
          .join("; ")
    );
  }

  if (profile.strongTopics.length > 0) {
    lines.push(
      `Strong / Mastered Topics: ` +
        profile.strongTopics
          .slice(0, 5)
          .map((s) => `${s.subject} — ${s.topic}`)
          .join("; ")
    );
  }

  if (profile.mistakePatterns.length > 0) {
    lines.push(
      `Frequent Mistake Patterns (${profile.totalTestsTaken} test(s) graded): ` +
        profile.mistakePatterns
          .slice(0, 5)
          .map((m) => `${m.pattern} (×${m.count})`)
          .join("; ")
    );
  }

  const ts = profile.teacherStyle;
  if (ts.papersAnalyzed > 0) {
    const totalDiff =
      ts.difficultyTotals.easy + ts.difficultyTotals.medium + ts.difficultyTotals.hard;
    if (totalDiff > 0) {
      const e = Math.round((ts.difficultyTotals.easy / totalDiff) * 100);
      const m = Math.round((ts.difficultyTotals.medium / totalDiff) * 100);
      const h = Math.max(0, 100 - e - m);
      lines.push(
        `Test-Maker Difficulty Tendency (${ts.papersAnalyzed} paper(s)): ~${e}% easy / ${m}% medium / ${h}% hard`
      );
    }
    if (ts.recurringTopics.length > 0) {
      lines.push(`Test-Maker Favorite Topics: ${ts.recurringTopics.slice(0, 8).join(", ")}`);
    }
    if (ts.questionHabits.length > 0) {
      lines.push(`Learned Test-Maker Habits & Traps: ${ts.questionHabits.slice(0, 6).join(" | ")}`);
    }
    if (ts.markPatterns.length > 0) {
      lines.push(`Typical Mark Weightings: ${ts.markPatterns.slice(0, 5).join(" | ")}`);
    }
  }

  return lines.join("\n");
}
