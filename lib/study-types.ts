export type PriorityLevel = "HIGH" | "MED" | "LOW";

export interface ScannedTopic {
  id: string;
  index: string;
  subject: string;
  topic: string;
  priority: PriorityLevel;
  spottedMistakes: string;
  whyReviseFirst: string;
}

export interface PracticeQuestion {
  id: string;
  number: string;
  type: "MCQ" | "SHORT";
  marks: number;
  prompt: string;
  options?: string[];
  topicTag: string;
}

export interface PracticePaper {
  id: string;
  title: string;
  subject: string;
  difficulty: "Foundational" | "Standard" | "Challenge";
  totalMarks: number;
  createdAt: string;
  questions: PracticeQuestion[];
}

export type ErrorType = "CONCEPT GAP" | "CARELESS SLIP" | "CORRECT";

export interface GradedQuestionResult {
  number: string;
  earned: number;
  maxMarks: number;
  errorType: ErrorType;
  feedback: string;
}

export interface GradeReport {
  id: string;
  paperTitle: string;
  earnedScore: number;
  totalScore: number;
  breakdown: GradedQuestionResult[];
  improvementPlan: string[];
}

export type ScheduleCategory = "FIXED" | "REVISION" | "PROTECTED";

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

export const STORAGE_KEYS = {
  SCAN_TOPICS: "inundation_scan_topics_v1",
  ACTIVE_PAPER: "inundation_active_paper_v1",
  GRADE_REPORT: "inundation_grade_report_v1",
  SCHEDULE_BLOCKS: "inundation_schedule_blocks_v1",
} as const;

export const DEFAULT_SCAN_TOPICS: ScannedTopic[] = [
  {
    id: "topic-1",
    index: "01",
    subject: "Mathematics",
    topic: "Quadratic Equations — Factoring & Roots",
    priority: "HIGH",
    spottedMistakes: "Sign inversion on negative discriminant terms (Q3, Q5).",
    whyReviseFirst: "Core prerequisite for Friday's unit test; 2 recurring sign errors.",
  },
  {
    id: "topic-2",
    index: "02",
    subject: "Physics",
    topic: "Kinematics — Velocity-Time Graphs",
    priority: "MED",
    spottedMistakes: "Confused slope with area under curve on deceleration segment.",
    whyReviseFirst: "Quick conceptual fix with 3 targeted graph drills.",
  },
  {
    id: "topic-3",
    index: "03",
    subject: "Chemistry",
    topic: "Balancing Redox Half-Reactions",
    priority: "LOW",
    spottedMistakes: "Minor coefficient omission on H₂O count in basic medium.",
    whyReviseFirst: "Method is solid; only needs a 10-minute accuracy check.",
  },
];

export const DEFAULT_PRACTICE_PAPER: PracticePaper = {
  id: "paper-quad-01",
  title: "Targeted Practice Sheet — Algebra & Motion",
  subject: "Mathematics",
  difficulty: "Standard",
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
      type: "SHORT",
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
      earned: 4,
      maxMarks: 4,
      errorType: "CORRECT",
      feedback: "Clean factoring and accurate sign check on both roots.",
    },
    {
      number: "02",
      earned: 4,
      maxMarks: 6,
      errorType: "CONCEPT GAP",
      feedback:
        "Substituted b² - 4ac correctly (-24), but stated two real roots instead of zero real roots.",
    },
    {
      number: "03",
      earned: 4,
      maxMarks: 4,
      errorType: "CORRECT",
      feedback: "Correctly split the middle term into -9x and -2x.",
    },
    {
      number: "04",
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
    startTime: "08:00",
    endTime: "15:15",
    title: "School Classes & Labs",
    detail: "Core timetable blocks",
    category: "FIXED",
  },
  {
    id: "blk-2",
    startTime: "15:30",
    endTime: "16:15",
    title: "Decompress & Snack",
    detail: "Protected transition buffer after school",
    category: "PROTECTED",
  },
  {
    id: "blk-3",
    startTime: "16:30",
    endTime: "17:15",
    title: "Mathematics — Quadratic Equations",
    detail: "P1 High Priority · Factoring & discriminant drill",
    category: "REVISION",
  },
  {
    id: "blk-4",
    startTime: "17:30",
    endTime: "18:00",
    title: "Physics — Kinematics Graphs",
    detail: "P2 Medium · Velocity-time slope review",
    category: "REVISION",
  },
  {
    id: "blk-5",
    startTime: "18:00",
    endTime: "21:30",
    title: "Robotics Club, Dinner & Rest",
    detail: "Protected evening — no study overflow",
    category: "PROTECTED",
  },
];
