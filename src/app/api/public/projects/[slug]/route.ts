import { apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { requirePublicProjectAccess } from "@/lib/auth/public-access";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { slug } = await context.params;
    const { project } = await requirePublicProjectAccess(slug);

    return apiOk({ project }, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
