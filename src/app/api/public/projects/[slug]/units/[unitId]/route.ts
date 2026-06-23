import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { optionalUuid } from "@/lib/api/validation";
import { requirePublicProjectAccess } from "@/lib/auth/public-access";
import { getPublicProjectUnitById } from "@/lib/db/units";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ slug: string; unitId: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { slug, unitId: rawUnitId } = await context.params;
    const unitId = optionalUuid(rawUnitId, "unitId");

    if (!unitId) {
      throw new ApiError("VALIDATION_ERROR", "unitId is required.", 400);
    }

    const access = await requirePublicProjectAccess(slug);
    const unit = await getPublicProjectUnitById(access.tenantId, access.project.id, unitId);

    if (!unit) {
      throw new ApiError("UNIT_NOT_FOUND", "Unit was not found.", 404);
    }

    return apiOk({ unit }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
