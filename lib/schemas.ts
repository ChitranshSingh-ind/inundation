import { z } from "zod";

export const PriorityLevelSchema = z.enum(["HIGH", "MED", "LOW"]);
export const DifficultyLevelSchema = z.enum(["easy", "medium", "hard"]);

export const ScannedTopicSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  index: z.string().min(1).max(8).optional(),
  subject: z.string().min(1).max(80).optional(),
  topic: z.string().min(1).max(160),
  priority: PriorityLevelSchema,
  importance: z.number().min(1).max(100).optional(),
  difficulty: DifficultyLevelSchema.optional(),
  keyPoints: z.array(z.string().min(1).max(240)).max(6).optional(),
  spottedMistakes: z.string().min(1).max(500),
  whyReviseFirst: z.string().min(1).max(360),
});

export const ScanDifficultyBreakdownSchema = z.object({
  easy: z.number().min(0).max(100),
  medium: z.number().min(0).max(100),
  hard: z.number().min(0).max(100),
});

export const MistralAnalyzeOutputSchema = z.object({
  subject: z.string().trim().min(1).max(80).optional(),
  summary: z.string().trim().min(1).max(600).optional(),
  difficultyBreakdown: ScanDifficultyBreakdownSchema.optional(),
  recommendedFocus: z.array(z.string().trim().min(1).max(280)).max(6).optional(),
  testMakerHabits: z.array(z.string().trim().min(1).max(180)).max(6).optional(),
  markPatterns: z.array(z.string().trim().min(1).max(140)).max(5).optional(),
  topics: z.array(ScannedTopicSchema).min(1).max(10),
});

export const GenerateTestRequestSchema = z.object({
  scanId: z.string().trim().min(1).max(64).optional(),
  subject: z.string().trim().min(1).max(80),
  customTopics: z.string().trim().max(600).optional(),
  difficulty: z.enum(["easy", "medium", "hard", "Foundational", "Standard", "Challenge"]),
  questionCount: z.number().int().min(2).max(12),
});

export const StoredPracticeQuestionSchema = z
  .object({
    id: z.string().min(1).max(64).optional(),
    number: z.string().min(1).max(8).optional(),
    type: z.enum(["MCQ", "SHORT", "LONG"]),
    marks: z.number().int().min(1).max(20),
    topicTag: z.string().min(1).max(80),
    prompt: z.string().min(1).max(1200),
    options: z.array(z.string().min(1).max(300)).max(6).optional(),
    expectedAnswer: z.string().min(1).max(1200).optional(),
    rubric: z.string().min(1).max(800).optional(),
  })
  .superRefine((q, ctx) => {
    if (q.type === "MCQ" && (!q.options || q.options.length < 2)) {
      ctx.addIssue({
        code: "custom",
        message: "MCQ questions must provide at least 2 options.",
        path: ["options"],
      });
    }
  });

export const MistralPracticePaperOutputSchema = z.object({
  title: z.string().trim().min(1).max(180),
  subject: z.string().trim().min(1).max(80).optional(),
  difficulty: z
    .enum(["easy", "medium", "hard", "Foundational", "Standard", "Challenge"])
    .optional(),
  questions: z.array(StoredPracticeQuestionSchema).min(1).max(12),
});

export const GradedQuestionResultSchema = z.object({
  number: z.string().min(1).max(8),
  prompt: z.string().max(1200).optional(),
  studentAnswer: z.string().max(1200).optional(),
  correctAnswer: z.string().max(1200).optional(),
  earned: z.number().min(0).max(20),
  maxMarks: z.number().min(0.5).max(20),
  errorType: z.enum(["CONCEPT GAP", "CARELESS SLIP", "CORRECT"]),
  feedback: z.string().min(1).max(600),
});

export const GradeReportSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  paperTitle: z.string().min(1).max(180),
  earnedScore: z.number().min(0).max(300),
  totalScore: z.number().min(0.5).max(300),
  breakdown: z.array(GradedQuestionResultSchema).min(1).max(12),
  improvementPlan: z.array(z.string().min(1).max(360)).min(1).max(6),
});

export const GradeJsonRequestSchema = z.object({
  testId: z.string().trim().min(1).max(64).optional(),
  paperTitle: z.string().trim().max(180).optional(),
  answers: z.record(z.string().max(64), z.string().max(4000)).optional(),
});

const HHMM_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const ScheduleDaySchema = z.enum([
  "DAILY",
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
  "SUN",
]);

export const ScheduleCategorySchema = z.enum(["FIXED", "REVISION", "PROTECTED"]);
export const SchedulePrioritySchema = z.enum(["P1", "P2", "P3"]);

export const ScheduleBlockSchema = z
  .object({
    id: z.string().min(1).max(64),
    startTime: z.string().regex(HHMM_REGEX, "Use 24h HH:MM format."),
    endTime: z.string().regex(HHMM_REGEX, "Use 24h HH:MM format."),
    title: z.string().trim().min(1).max(120),
    detail: z.string().trim().max(240).optional().default(""),
    category: ScheduleCategorySchema,
    dayOfWeek: ScheduleDaySchema.optional().default("DAILY"),
    priority: SchedulePrioritySchema.optional().default("P2"),
  })
  .superRefine((blk, ctx) => {
    if (blk.startTime >= blk.endTime) {
      ctx.addIssue({
        code: "custom",
        message: "End time must be after start time.",
        path: ["endTime"],
      });
    }
  });

export const ScheduleCreateRequestSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    detail: z.string().trim().max(240).optional().default(""),
    category: ScheduleCategorySchema,
    dayOfWeek: ScheduleDaySchema.optional().default("MON"),
    startTime: z.string().regex(HHMM_REGEX, "Use 24h HH:MM format."),
    endTime: z.string().regex(HHMM_REGEX, "Use 24h HH:MM format."),
    priority: SchedulePrioritySchema.optional().default("P2"),
  })
  .superRefine((blk, ctx) => {
    if (blk.startTime >= blk.endTime) {
      ctx.addIssue({
        code: "custom",
        message: "End time must be after start time.",
        path: ["endTime"],
      });
    }
  });

export const ScheduleAutoGenerateRequestSchema = z.object({
  action: z.literal("autoGenerate"),
  replaceExistingRevision: z.boolean().optional().default(true),
  preferredStartTime: z.string().regex(HHMM_REGEX).optional().default("16:00"),
  preferredEndTime: z.string().regex(HHMM_REGEX).optional().default("21:30"),
  sessionsPerWeek: z.number().int().min(1).max(14).optional().default(6),
  obligationsPrompt: z.string().trim().max(1000).optional().default(""),
  saveObligationsToTimetable: z.boolean().optional().default(true),
});

export const SchedulePatchRequestSchema = z
  .object({
    id: z.string().trim().min(1).max(64),
    title: z.string().trim().min(1).max(120).optional(),
    detail: z.string().trim().max(240).optional(),
    category: ScheduleCategorySchema.optional(),
    dayOfWeek: ScheduleDaySchema.optional(),
    startTime: z.string().regex(HHMM_REGEX, "Use 24h HH:MM format.").optional(),
    endTime: z.string().regex(HHMM_REGEX, "Use 24h HH:MM format.").optional(),
    priority: SchedulePrioritySchema.optional(),
  })
  .superRefine((blk, ctx) => {
    if (blk.startTime && blk.endTime && blk.startTime >= blk.endTime) {
      ctx.addIssue({
        code: "custom",
        message: "End time must be after start time.",
        path: ["endTime"],
      });
    }
  });

export const ScheduleUpdateRequestSchema = z.object({
  blocks: z.array(ScheduleBlockSchema).max(60),
});

export const MistralSchedulePlanOutputSchema = z.object({
  summary: z.string().max(400).optional(),
  respectedNote: z.string().max(400).optional(),
  obligations: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        detail: z.string().trim().max(240).optional().default(""),
        category: z.enum(["FIXED", "PROTECTED"]).optional().default("PROTECTED"),
        dayOfWeek: ScheduleDaySchema.optional().default("DAILY"),
        startTime: z.string().regex(HHMM_REGEX),
        endTime: z.string().regex(HHMM_REGEX),
      })
    )
    .max(12)
    .optional()
    .default([]),
  blocks: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        detail: z.string().trim().max(240).optional().default(""),
        dayOfWeek: ScheduleDaySchema.refine((d) => d !== "DAILY", {
          message: "Use specific weekday MON-SUN for revision sessions.",
        }),
        startTime: z.string().regex(HHMM_REGEX),
        endTime: z.string().regex(HHMM_REGEX),
        priority: SchedulePrioritySchema.optional().default("P1"),
      })
    )
    .min(1)
    .max(14),
});

export const PredictTestRequestSchema = z.object({
  subject: z.string().trim().min(1).max(80),
  examTitle: z.string().trim().max(120).optional().default(""),
  syllabusNotes: z.string().trim().max(1200).optional().default(""),
});

export const MistralPredictTestOutputSchema = z.object({
  examTitle: z.string().trim().min(1).max(160),
  subject: z.string().trim().min(1).max(80),
  confidence: z.enum(["LOW", "MEDIUM", "HIGH"]),
  readinessScore: z.number().min(0).max(100),
  summary: z.string().trim().min(1).max(600),
  predictedDifficultyMix: ScanDifficultyBreakdownSchema,
  predictedTopics: z
    .array(
      z.object({
        topic: z.string().trim().min(1).max(140),
        likelihoodPct: z.number().min(1).max(100),
        expectedFormat: z.enum(["MCQ", "SHORT", "LONG", "MIXED"]),
        expectedMarks: z.number().int().min(1).max(40),
        teacherAngle: z.string().trim().min(1).max(280),
        studentStatus: z.enum(["WEAK", "SHAKY", "STRONG"]),
      })
    )
    .min(2)
    .max(8),
  likelyTraps: z.array(z.string().trim().min(1).max(240)).min(1).max(6),
  predictedQuestions: z
    .array(
      z.object({
        type: z.enum(["MCQ", "SHORT", "LONG"]),
        marks: z.number().int().min(1).max(20),
        topicTag: z.string().trim().min(1).max(80),
        prompt: z.string().trim().min(1).max(500),
      })
    )
    .min(2)
    .max(6),
  gamePlan: z.array(z.string().trim().min(1).max(280)).min(2).max(6),
});

export const BugTicketCreateSchema = z.object({
  title: z.string().trim().min(3, "Enter a short title (at least 3 characters).").max(120),
  category: z.enum(["BUG", "AI_ERROR", "UI", "AUTH", "OTHER"]).optional().default("BUG"),
  severity: z.enum(["LOW", "MEDIUM", "HIGH"]).optional().default("MEDIUM"),
  pageUrl: z.string().trim().max(300).optional().default(""),
  description: z
    .string()
    .trim()
    .min(10, "Please describe the bug in at least 10 characters.")
    .max(2000),
  userAgent: z.string().trim().max(300).optional(),
});
