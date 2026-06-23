import { ApiError, apiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { requireDashboardAuth } from "@/lib/auth/dashboard-auth";
import { prisma } from "@/lib/db/prisma";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const requestId = createRequestId();

  try {
    const auth = await requireDashboardAuth(request);
    await prisma.$queryRaw`SELECT 1`;
    return apiOk({ database: "ok", tenantSlug: auth.tenantSlug }, requestId);
  } catch (error) {
    if (error instanceof ApiError) {
      return apiErrorFromUnknown(error, requestId);
    }

    return apiError("DB_UNAVAILABLE", "Database is unavailable.", requestId, 503);
  }
}
