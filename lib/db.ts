import fs from "fs/promises";
import path from "path";
import {
  DEFAULT_GRADE_REPORT,
  DEFAULT_PRACTICE_PAPER,
  DEFAULT_SCAN_TOPICS,
  DEFAULT_SCHEDULE_BLOCKS,
  GradeReport,
  PracticePaper,
  ScannedTopic,
  ScheduleBlock,
} from "./study-types";

export interface UserStudyRecord {
  scanTopics: ScannedTopic[];
  activePaper: PracticePaper;
  gradeReport: GradeReport;
  scheduleBlocks: ScheduleBlock[];
  updatedAt: string;
}

type DatabaseShape = Record<string, UserStudyRecord>;

function getDbPath(): string {
  const custom = process.env.DATABASE_PATH?.trim();
  if (custom) {
    return path.isAbsolute(custom)
      ? custom
      : path.join(/*turbopackIgnore: true*/ process.cwd(), custom);
  }
  return path.join(process.cwd(), ".data", "inundation-db.json");
}

function createInitialRecord(): UserStudyRecord {
  return {
    scanTopics: DEFAULT_SCAN_TOPICS,
    activePaper: DEFAULT_PRACTICE_PAPER,
    gradeReport: DEFAULT_GRADE_REPORT,
    scheduleBlocks: DEFAULT_SCHEDULE_BLOCKS,
    updatedAt: new Date().toISOString(),
  };
}

let writeQueue: Promise<void> = Promise.resolve();

async function readAll(): Promise<DatabaseShape> {
  const dbPath = getDbPath();
  try {
    const raw = await fs.readFile(/*turbopackIgnore: true*/ dbPath, "utf8");
    const parsed = JSON.parse(raw) as DatabaseShape;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function writeAll(data: DatabaseShape): Promise<void> {
  const dbPath = getDbPath();
  const dir = path.dirname(dbPath);
  await fs.mkdir(dir, { recursive: true, mode: 0o700 });
  const tempPath = `${dbPath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tempPath, JSON.stringify(data, null, 2), {
    encoding: "utf8",
    mode: 0o600,
  });
  await fs.rename(tempPath, dbPath);
}

/**
 * Fetches study data strictly scoped to the verified session's userId.
 */
export async function getUserStudyData(userId: string): Promise<UserStudyRecord> {
  const db = await readAll();
  return db[userId] ?? createInitialRecord();
}

/**
 * Updates study data strictly scoped to the verified session's userId.
 */
export async function updateUserStudyData(
  userId: string,
  updater: (current: UserStudyRecord) => Partial<UserStudyRecord>
): Promise<UserStudyRecord> {
  let result: UserStudyRecord = createInitialRecord();

  writeQueue = writeQueue.then(async () => {
    const db = await readAll();
    const current = db[userId] ?? createInitialRecord();
    const patch = updater(current);
    result = {
      ...current,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    db[userId] = result;
    await writeAll(db);
  });

  await writeQueue;
  return result;
}
