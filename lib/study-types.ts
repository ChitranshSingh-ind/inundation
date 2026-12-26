export type PriorityLevel = "HIGH" | "MED" | "LOW";
export type DifficultyLevel = "easy" | "medium" | "hard";

export interface ScannedTopic {
  id: string;
  index: string;
  subject: string;
  topic: string;
  priority: PriorityLevel;
  importance?: number;
  difficulty?: DifficultyLevel;
  keyPoints?: string[];
  spottedMistakes: string;
  whyReviseFirst: string;
}

export interface ScanDifficultyBreakdown {
  easy: number;
  medium: number;
  hard: number;
}

export interface StoredScanPayloadV2 {
  version: 2;
  summary: string;
  difficultyBreakdown: ScanDifficultyBreakdown;
  recommendedFocus: string[];
  topics: ScannedTopic[];
}

export interface ScanHistoryItem {
  id: string;
  subject: string;
  summary: string;
  topics: ScannedTopic[];
  difficultyBreakdown: ScanDifficultyBreakdown;
  recommendedFocus: string[];
  createdAt: string;
}

export function normalizeDifficulty(
  value?: string | null
): DifficultyLevel {
  const lower = (value ?? "").trim().toLowerCase();
  if (lower === "easy" || lower === "foundational") return "easy";
  if (lower === "hard" || lower === "challenge") return "hard";
  return "medium";
}

export function formatDifficultyLabel(value?: string | null): string {
  const norm = normalizeDifficulty(value);
  if (norm === "easy") return "Easy";
  if (norm === "hard") return "Hard";
  return "Medium";
}

/**
 * Safely unpacks either legacy array ScanAnalysis.topics or the enriched v2 envelope.
 * Preserves 100% compatibility with existing Neon PostgreSQL rows without a schema migration.
 */
export function parseStoredScanPayload(
  raw: unknown,
  fallbackSubject = "General"
): {
  summary: string;
  difficultyBreakdown: ScanDifficultyBreakdown;
  recommendedFocus: string[];
  topics: ScannedTopic[];
} {
  if (Array.isArray(raw)) {
    const topics = raw as ScannedTopic[];
    const breakdown = computeDifficultyBreakdown(topics);
    const recommendedFocus = topics
      .filter((t) => t.priority === "HIGH")
      .slice(0, 3)
      .map((t) => t.topic);
    return {
      summary:
        topics.length > 0
          ? `Extracted ${topics.length} topic(s) for ${fallbackSubject}.`
          : `No topics extracted for ${fallbackSubject}.`,
      difficultyBreakdown: breakdown,
      recommendedFocus:
        recommendedFocus.length > 0
          ? recommendedFocus
          : topics.slice(0, 2).map((t) => t.topic),
      topics,
    };
  }

  if (raw && typeof raw === "object") {
    const obj = raw as Partial<StoredScanPayloadV2>;
    const topics = Array.isArray(obj.topics) ? (obj.topics as ScannedTopic[]) : [];
    const breakdown =
      obj.difficultyBreakdown &&
      typeof obj.difficultyBreakdown.easy === "number" &&
      typeof obj.difficultyBreakdown.medium === "number" &&
      typeof obj.difficultyBreakdown.hard === "number"
        ? obj.difficultyBreakdown
        : computeDifficultyBreakdown(topics);
    return {
      summary:
        typeof obj.summary === "string" && obj.summary.trim()
          ? obj.summary
          : `Extracted ${topics.length} topic(s) for ${fallbackSubject}.`,
      difficultyBreakdown: breakdown,
      recommendedFocus: Array.isArray(obj.recommendedFocus)
        ? obj.recommendedFocus.filter((item): item is string => typeof item === "string")
        : [],
      topics,
    };
  }

  return {
    summary: `No topics extracted for ${fallbackSubject}.`,
    difficultyBreakdown: { easy: 0, medium: 0, hard: 0 },
    recommendedFocus: [],
    topics: [],
  };
}

export function computeDifficultyBreakdown(
  topics: ScannedTopic[]
): ScanDifficultyBreakdown {
  if (topics.length === 0) return { easy: 0, medium: 0, hard: 0 };
  let easy = 0;
  let medium = 0;
  let hard = 0;
  for (const t of topics) {
    const level =
      t.difficulty ??
      (t.priority === "HIGH" ? "hard" : t.priority === "LOW" ? "easy" : "medium");
    if (level === "easy") easy += 1;
    else if (level === "hard") hard += 1;
    else medium += 1;
  }
  const total = topics.length;
  return {
    easy: Math.round((easy / total) * 100),
    medium: Math.round((medium / total) * 100),
    hard: Math.round((hard / total) * 100),
  };
}

export interface PracticeQuestion {
  id: string;
  number: string;
  type: "MCQ" | "SHORT" | "LONG";
  marks: number;
  prompt: string;
  options?: string[];
  topicTag: string;
}

/** Server-only question shape containing answer keys & grading rubrics stored in PostgreSQL. */
export interface StoredPracticeQuestion extends PracticeQuestion {
  expectedAnswer?: string;
  rubric?: string;
}

export interface PracticePaper {
  id: string;
  title: string;
  subject: string;
  difficulty: DifficultyLevel | "Foundational" | "Standard" | "Challenge";
  totalMarks: number;
  createdAt: string;
  questions: PracticeQuestion[];
}

export function stripAnswerKeys(questions: StoredPracticeQuestion[]): PracticeQuestion[] {
  return questions.map((q) => ({
    id: q.id,
    number: q.number,
    type: q.type,
    marks: q.marks,
    prompt: q.prompt,
    ...(q.options ? { options: q.options } : {}),
    topicTag: q.topicTag,
  }));
}

export type ErrorType = "CONCEPT GAP" | "CARELESS SLIP" | "CORRECT";

export interface GradedQuestionResult {
  number: string;
  prompt?: string;
  studentAnswer?: string;
  correctAnswer?: string;
  earned: number;
  maxMarks: number;
  errorType: ErrorType;
  feedback: string;
}

export interface GradeReport {
  id: string;
  testId?: string | null;
  paperTitle: string;
  earnedScore: number;
  totalScore: number;
  breakdown: GradedQuestionResult[];
  improvementPlan: string[];
  createdAt?: string;
}

export type ScheduleCategory = "FIXED" | "REVISION" | "PROTECTED";

export const SCHEDULE_DAYS = [
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
  "SUN",
] as const;

export type ScheduleDayCode = (typeof SCHEDULE_DAYS)[number];
export type ScheduleDayOrDaily = ScheduleDayCode | "DAILY";

export const SCHEDULE_DAY_LABELS: Record<ScheduleDayOrDaily, string> = {
  DAILY: "Every Day",
  MON: "Mon",
  TUE: "Tue",
  WED: "Wed",
  THU: "Thu",
  FRI: "Fri",
  SAT: "Sat",
  SUN: "Sun",
};

export interface ScheduleBlock {
  id: string;
  startTime: string;
  endTime: string;
  title: string;
  detail: string;
  category: ScheduleCategory;
  dayOfWeek?: string;
  priority?: "P1" | "P2" | "P3";
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function blocksOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string
): boolean {
  const as = timeToMinutes(aStart);
  const ae = timeToMinutes(aEnd);
  const bs = timeToMinutes(bStart);
  const be = timeToMinutes(bEnd);
  return as < be && bs < ae;
}

export function daysConflict(dayA: string, dayB: string): boolean {
  const a = (dayA || "DAILY").toUpperCase();
  const b = (dayB || "DAILY").toUpperCase();
  if (a === "DAILY" || b === "DAILY") return true;
  return a === b;
}

export const DEFAULT_SCAN_SUMMARY =
  "Sample ledger illustrating how uploaded worksheets, notes, and past tests are converted into ranked revision priorities.";

export const DEFAULT_SCAN_TOPICS: ScannedTopic[] = [
  {
    id: "topic-1",
    index: "01",
    subject: "Mathematics",
    topic: "Quadratic Equations — Factoring & Roots",
    priority: "HIGH",
    importance: 45,
    difficulty: "hard",
    keyPoints: [
      "Identify discriminant Δ = b² - 4ac sign cases",
      "Check both signs when splitting the middle term",
      "Verify physical constraints in word problems",
    ],
    spottedMistakes: "Sign inversion on negative discriminant terms (Q3, Q5).",
    whyReviseFirst: "Core prerequisite for Friday's unit test; 2 recurring sign errors.",
  },
  {
    id: "topic-2",
    index: "02",
    subject: "Physics",
    topic: "Kinematics — Velocity-Time Graphs",
    priority: "MED",
    importance: 35,
    difficulty: "medium",
    keyPoints: [
      "Slope equals instantaneous acceleration",
      "Signed area under the curve equals displacement",
    ],
    spottedMistakes: "Confused slope with area under curve on deceleration segment.",
    whyReviseFirst: "Quick conceptual fix with 3 targeted graph drills.",
  },
  {
    id: "topic-3",
    index: "03",
    subject: "Chemistry",
    topic: "Balancing Redox Half-Reactions",
    priority: "LOW",
    importance: 20,
    difficulty: "easy",
    keyPoints: [
      "Balance atoms other than O and H first",
      "Balance O with H₂O and H with H⁺/OH⁻",
    ],
    spottedMistakes: "Minor coefficient omission on H₂O count in basic medium.",
    whyReviseFirst: "Method is solid; only needs a 10-minute accuracy check.",
  },
];

export const DEFAULT_SCAN_DIFFICULTY: ScanDifficultyBreakdown = {
  easy: 33,
  medium: 33,
  hard: 34,
};

export const DEFAULT_SCAN_FOCUS: string[] = [
  "Master negative discriminant interpretation (Δ < 0 means zero real roots).",
  "Practice reading slope vs. area on deceleration velocity-time graphs.",
  "Run a 10-minute coefficient check on basic-medium redox half-reactions.",
];

export const DEFAULT_PRACTICE_PAPER: PracticePaper = {
  id: "paper-quad-01",
  title: "Targeted Practice Sheet — Algebra & Motion",
  subject: "Mathematics",
  difficulty: "medium",
  totalMarks: 20,
  createdAt: "TERM 02 · SHEET 01",
  questions: [
    {
      id: "q1",
      number: "01",
      type: "MCQ",
      marks: 4,
      topicTag: "QUADRATIC ROOTS",
      prompt: "Which values of x satisfy x² - 5x - 14 = 0?",
      options: ["A. x = 7, x = -2", "B. x = -7, x = 2", "C. x = 14, x = -1", "D. x = 5, x = -2"],
    },
    {
      id: "q2",
      number: "02",
      type: "SHORT",
      marks: 6,
      topicTag: "DISCRIMINANT",
      prompt:
        "Determine the number of real roots for 2x² + 4x + 5 = 0 using the discriminant. Show each substitution step.",
    },
    {
      id: "q3",
      number: "03",
      type: "MCQ",
      marks: 4,
      topicTag: "FACTORING",
      prompt: "Factor 3x² - 11x + 6 completely.",
      options: [
        "A. (3x - 2)(x - 3)",
        "B. (3x + 2)(x - 3)",
        "C. (3x - 3)(x - 2)",
        "D. (3x - 1)(x - 6)",
      ],
    },
    {
      id: "q4",
      number: "04",
      type: "LONG",
      marks: 6,
      topicTag: "WORD PROBLEM",
      prompt:
        "A rectangular garden has an area of 60 m² and its length is 7 m more than its width. Form a quadratic equation and solve for the width.",
    },
  ],
};

export const DEFAULT_GRADE_REPORT: GradeReport = {
  id: "grade-01",
  paperTitle: "Targeted Practice Sheet — Algebra & Motion",
  earnedScore: 16,
  totalScore: 20,
  breakdown: [
    {
      number: "01",
      prompt: "Which values of x satisfy x² - 5x - 14 = 0?",
      studentAnswer: "A. x = 7, x = -2",
      correctAnswer: "A. x = 7, x = -2",
      earned: 4,
      maxMarks: 4,
      errorType: "CORRECT",
      feedback: "Clean factoring and accurate sign check on both roots.",
    },
    {
      number: "02",
      prompt:
        "Determine the number of real roots for 2x² + 4x + 5 = 0 using the discriminant.",
      studentAnswer: "Δ = 16 - 40 = -24, so 2 real roots.",
      correctAnswer: "Δ = 4² - 4(2)(5) = -24 < 0 → 0 real roots.",
      earned: 4,
      maxMarks: 6,
      errorType: "CONCEPT GAP",
      feedback:
        "Substituted b² - 4ac correctly (-24), but stated two real roots instead of zero real roots.",
    },
    {
      number: "03",
      prompt: "Factor 3x² - 11x + 6 completely.",
      studentAnswer: "A. (3x - 2)(x - 3)",
      correctAnswer: "A. (3x - 2)(x - 3)",
      earned: 4,
      maxMarks: 4,
      errorType: "CORRECT",
      feedback: "Correctly split the middle term into -9x and -2x.",
    },
    {
      number: "04",
      prompt:
        "A rectangular garden has an area of 60 m² and its length is 7 m more than its width.",
      studentAnswer: "w(w + 7) = 60 → w = 5 or w = -12",
      correctAnswer: "w = 5 m (reject negative width w = -12).",
      earned: 4,
      maxMarks: 6,
      errorType: "CARELESS SLIP",
      feedback:
        "Equation w(w + 7) = 60 is right, but forgot to reject the negative width w = -12.",
    },
  ],
  improvementPlan: [
    "Review the 3 discriminant cases (Δ > 0, Δ = 0, Δ < 0) before starting timed drills.",
    "Always underline physical constraints in word problems (length/width > 0) before writing the final answer.",
    "Schedule a 20-minute follow-up quiz on discriminant interpretation tomorrow at 16:30.",
  ],
};

export const DEFAULT_SCHEDULE_BLOCKS: ScheduleBlock[] = [
  {
    id: "blk-1",
    dayOfWeek: "DAILY",
    startTime: "08:00",
    endTime: "15:15",
    title: "School Classes & Labs",
    detail: "Core timetable blocks",
    category: "FIXED",
    priority: "P2",
  },
  {
    id: "blk-2",
    dayOfWeek: "DAILY",
    startTime: "15:30",
    endTime: "16:15",
    title: "Decompress & Snack",
    detail: "Protected transition buffer after school",
    category: "PROTECTED",
    priority: "P2",
  },
  {
    id: "blk-3",
    dayOfWeek: "MON",
    startTime: "16:30",
    endTime: "17:15",
    title: "Mathematics — Quadratic Equations",
    detail: "P1 High Priority · Factoring & discriminant drill",
    category: "REVISION",
    priority: "P1",
  },
  {
    id: "blk-4",
    dayOfWeek: "TUE",
    startTime: "17:00",
    endTime: "17:45",
    title: "Physics — Kinematics Graphs",
    detail: "P2 Medium · Velocity-time slope review",
    category: "REVISION",
    priority: "P2",
  },
  {
    id: "blk-5",
    dayOfWeek: "DAILY",
    startTime: "18:00",
    endTime: "21:30",
    title: "Clubs, Dinner & Rest",
    detail: "Protected evening — no study overflow",
    category: "PROTECTED",
    priority: "P2",
  },
];
