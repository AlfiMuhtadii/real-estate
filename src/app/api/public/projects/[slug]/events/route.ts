import { apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import { getRequestMetadata } from "@/lib/api/request";
import { requirePublicProjectAccess } from "@/lib/auth/public-access";
import { createPublicInteractionEvent, parseInteractionEventInput } from "@/lib/db/events";
import { readGuardedPublicJsonBody } from "@/lib/security/public-abuse-guard";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const requestId = createRequestId();

  try {
    const { slug } = await context.params;
    const body = await readGuardedPublicJsonBody(request, {
      maxBytes: 8 * 1024,
      honeypotFields: ["website", "companyWebsite", "_gotcha"],
      rateLimit: {
        namespace: "public_events",
        max: 120,
        windowMs: 60_000,
      },
    });
    const access = await requirePublicProjectAccess(slug);

    const input = parseInteractionEventInput(body);
    const event = await createPublicInteractionEvent(
      access.tenantId,
      access.project.id,
      input,
      getRequestMetadata(request, requestId),
    );

    return apiOk({ event }, requestId, 201);
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
