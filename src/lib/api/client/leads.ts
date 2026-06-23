import { requestJson } from "@/lib/api/client/http";
import type { LeadCreateInput, LeadResult } from "@/lib/api/client/types";

/** POST /api/public/projects/:slug/leads */
export async function postLead(slug: string, input: LeadCreateInput): Promise<LeadResult> {
  const encoded = encodeURIComponent(slug);
  const result = await requestJson<{ lead: LeadResult }>(
    `/api/public/projects/${encoded}/leads`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
  return result.lead;
}
