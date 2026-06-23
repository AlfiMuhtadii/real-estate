import { apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { requirePublicProjectAccess } from "@/lib/auth/public-access";
import { listPublicProjectUnits } from "@/lib/db/units";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { slug } = await context.params;
    const access = await requirePublicProjectAccess(slug);
    const units = await listPublicProjectUnits(access.tenantId, access.project.id);

    return apiOk({ units }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
