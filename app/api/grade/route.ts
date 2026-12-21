import { NextResponse } from "next/server";
import { requireApiSession } from "@/lib/auth";
import { getUserStudyData, updateUserStudyData } from "@/lib/db";
import { callMistralStructured } from "@/lib/mistral";
import { checkRateLimit } from "@/lib/rate-limit";
import { GradeReportSchema } from "@/lib/schemas";
import { validateUploadedImages } from "@/lib/upload-validation";

export async function GET() {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  const data = await getUserStudyData(auth.session.userId);
  return NextResponse.json({ report: data.gradeReport });
}

export async function POST(request: Request) {
  const auth = await requireApiSession();
  if (auth.errorResponse) return auth.errorResponse;

  const rateLimited = checkRateLimit(auth.session.userId, "/api/grade", 10, 60_000);
  if (rateLimited) return rateLimited;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data with answer sheet images." },
      { status: 400 }
    );
  }

  const rawFiles = formData
    .getAll("files")
    .filter((item): item is File => item instanceof File);
  const paperTitle = String(formData.get("paperTitle") ?? "").trim().slice(0, 160);

  const validated = await validateUploadedImages(rawFiles);
  if (validated.errorResponse) return validated.errorResponse;

  const userData = await getUserStudyData(auth.session.userId);
  const activePaper = userData.activePaper;

  try {
    const report = await callMistralStructured({
      model: "pixtral-12b-2409",
      systemPrompt:
        "You are Inundation, a supportive teacher grading handwritten student answers. Return JSON matching GradeReport: `id`, `paperTitle`, `earnedScore`, `totalScore`, `breakdown` (array of `number`, `earned`, `maxMarks`, `errorType`: 'CONCEPT GAP' | 'CARELESS SLIP' | 'CORRECT', `feedback`), and `improvementPlan` (array of 2-4 concise action items).",
      userText: `Paper title: ${paperTitle || activePaper.title}\nQuestions: ${JSON.stringify(activePaper.questions)}`,
      images: validated.images,
      schema: GradeReportSchema,
    });

    await updateUserStudyData(auth.session.userId, () => ({
      gradeReport: report,
    }));

    return NextResponse.json({ report });
  } catch (err) {
    const message = err instanceof Error ? err.message : "UNKNOWN";
    if (message === "MISTRAL_API_KEY_MISSING") {
      return NextResponse.json(
        { error: "Mistral API key is not configured on the server." },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: "Could not grade the uploaded answer sheet. Please try again." },
      { status: 502 }
    );
  }
}
