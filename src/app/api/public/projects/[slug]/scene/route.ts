import { ApiError, apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { requirePublicProjectAccess } from "@/lib/auth/public-access";
import { getScenePayloadByProjectId } from "@/lib/db/scenes";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { slug } = await context.params;
    const access = await requirePublicProjectAccess(slug);
    const scene = await getScenePayloadByProjectId(access.tenantId, access.project.id);

    if (!scene) {
      throw new ApiError("SCENE_NOT_FOUND", "Scene was not found.", 404);
    }

    return apiOk(scene, requestId);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
