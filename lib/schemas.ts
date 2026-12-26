import { z } from "zod";

export const PriorityLevelSchema = z.enum(["HIGH", "MED", "LOW"]);

export const ScannedTopicSchema = z.object({
  id: z.string().min(1).max(64),
  index: z.string().min(1).max(8),
  subject: z.string().min(1).max(80),
  topic: z.string().min(1).max(160),
  priority: PriorityLevelSchema,
  spottedMistakes: z.string().min(1).max(400),
  whyReviseFirst: z.string().min(1).max(300),
});

export const MistralAnalyzeOutputSchema = z.object({
  topics: z.array(ScannedTopicSchema).min(1).max(10),
});

export const GenerateTestRequestSchema = z.object({
  subject: z.string().trim().min(1).max(80),
  difficulty: z.enum(["Foundational", "Standard", "Challenge"]),
  questionCount: z.number().int().min(2).max(12),
});

export const PracticeQuestionSchema = z
  .object({
    id: z.string().min(1).max(64),
    number: z.string().min(1).max(8),
    type: z.enum(["MCQ", "SHORT"]),
    marks: z.number().int().min(1).max(20),
    topicTag: z.string().min(1).max(60),
    prompt: z.string().min(1).max(1000),
    options: z.array(z.string().min(1).max(300)).max(6).optional(),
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

export const PracticePaperSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  title: z.string().min(1).max(160),
  subject: z.string().min(1).max(80),
  difficulty: z.enum(["Foundational", "Standard", "Challenge"]),
  totalMarks: z.number().min(1).max(300).optional(),
  createdAt: z.string().min(1).max(60).optional(),
  questions: z.array(PracticeQuestionSchema).min(1).max(12),
});

export const GradedQuestionResultSchema = z.object({
  number: z.string().min(1).max(8),
  earned: z.number().min(0).max(20),
  maxMarks: z.number().min(0.5).max(20),
  errorType: z.enum(["CONCEPT GAP", "CARELESS SLIP", "CORRECT"]),
  feedback: z.string().min(1).max(500),
});

export const GradeReportSchema = z.object({
  id: z.string().min(1).max(64).optional(),
  paperTitle: z.string().min(1).max(160),
  earnedScore: z.number().min(0).max(300),
  totalScore: z.number().min(0.5).max(300),
  breakdown: z.array(GradedQuestionResultSchema).min(1).max(12),
  improvementPlan: z.array(z.string().min(1).max(300)).min(1).max(6),
});

export const ScheduleBlockSchema = z.object({
  id: z.string().min(1).max(64),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  title: z.string().trim().min(1).max(120),
  detail: z.string().trim().max(240),
  category: z.enum(["FIXED", "REVISION", "PROTECTED"]),
  dayOfWeek: z.string().trim().min(1).max(16).optional(),
  priority: z.enum(["P1", "P2", "P3"]).optional(),
});

export const ScheduleUpdateRequestSchema = z.object({
  blocks: z.array(ScheduleBlockSchema).max(30),
});
