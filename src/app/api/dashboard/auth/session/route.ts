import { apiErrorFromUnknown, apiOk, createRequestId } from "@/lib/api/response";
import {
  issueDashboardSession,
  parseDashboardLoginInput,
  readDashboardLoginJsonBody,
} from "@/lib/auth/dashboard-login";
import { createDashboardLoginRequestFingerprint } from "@/lib/auth/login-rate-limit";
import { DASHBOARD_SESSION_COOKIE_NAME } from "@/lib/auth/session";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const requestId = createRequestId();

  try {
    const requestFingerprint = createDashboardLoginRequestFingerprint(request);
    const body = await readDashboardLoginJsonBody(request, {
      fingerprint: requestFingerprint,
    });
    const input = parseDashboardLoginInput(body);
    const result = await issueDashboardSession(input, {
      requestId,
      userAgent: request.headers.get("user-agent"),
      requestFingerprint,
    });
    const response = apiOk(result, requestId, 201);

    response.cookies.set(DASHBOARD_SESSION_COOKIE_NAME, result.session.accessToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: result.session.expiresInSeconds,
    });

    return response;
  } catch (error) {
    return apiErrorFromUnknown(error, requestId);
  }
}
