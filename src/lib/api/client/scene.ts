import { requestJson } from "@/lib/api/client/http";
import type { ScenePayloadDto } from "@/lib/api/client/types";

/** GET /api/public/projects/:slug/scene */
export async function fetchScenePayload(
  slug: string,
  init?: RequestInit,
): Promise<ScenePayloadDto> {
  const encoded = encodeURIComponent(slug);
  return requestJson<ScenePayloadDto>(`/api/public/projects/${encoded}/scene`, {
    method: "GET",
    ...init,
  });
}
