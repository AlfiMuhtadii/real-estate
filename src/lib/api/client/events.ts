import { requestJson } from "@/lib/api/client/http";
import type { InteractionEventInput, InteractionEventResult } from "@/lib/api/client/types";

/** POST /api/public/projects/:slug/events */
export async function postInteractionEvent(
  slug: string,
  input: InteractionEventInput,
): Promise<InteractionEventResult> {
  const encoded = encodeURIComponent(slug);
  const result = await requestJson<{ event: InteractionEventResult }>(
    `/api/public/projects/${encoded}/events`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
  return result.event;
}
