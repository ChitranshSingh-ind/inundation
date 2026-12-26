import { NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/admin-auth";
import { getAdminOverviewData } from "@/lib/admin-overview";
import { checkRateLimit } from "@/lib/rate-limit";

export async function GET() {
  const authResult = await requireAdminApi();
  if (authResult.errorResponse) return authResult.errorResponse;

  const rateLimited = checkRateLimit(authResult.admin.id, "/api/admin/overview", 60, 60_000);
  if (rateLimited) return rateLimited;

  try {
    const data = await getAdminOverviewData();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "Failed to load admin overview metrics." },
      { status: 500 }
    );
  }
}
