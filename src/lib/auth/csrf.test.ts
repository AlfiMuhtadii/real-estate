import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/response";
import {
  DASHBOARD_CSRF_HEADER_NAME,
  createDashboardCsrfToken,
  requireDashboardCsrf,
  verifyDashboardCsrfToken,
} from "@/lib/auth/csrf";

const testSecret = "test-dashboard-session-secret-at-least-32-bytes";
const binding = {
  userId: "user_1",
  tenantId: "tenant_1",
  sessionId: "session_1",
};

function request(method: string, token?: string) {
  return new Request("https://example.test/api/dashboard/projects", {
    method,
    headers: token ? { [DASHBOARD_CSRF_HEADER_NAME]: token } : {},
  });
}

describe("dashboard csrf guard", () => {
  it("skips safe request methods", () => {
    expect(requireDashboardCsrf(request("GET"), binding, { secret: testSecret })).toBeNull();
  });

  it("rejects unsafe methods without a csrf token", () => {
    expect(() => requireDashboardCsrf(request("POST"), binding, { secret: testSecret })).toThrowError(ApiError);
  });

  it("accepts signed csrf tokens bound to the user, tenant, and session", () => {
    const token = createDashboardCsrfToken(binding, { secret: testSecret, now: 1_000_000 });
    const claims = requireDashboardCsrf(request("POST", token), binding, { secret: testSecret, now: 1_001_000 });

    expect(claims).toMatchObject({
      sub: "user_1",
      tenantId: "tenant_1",
      sid: "session_1",
    });
  });

  it("rejects csrf tokens bound to a different tenant", () => {
    const token = createDashboardCsrfToken(binding, { secret: testSecret, now: 1_000_000 });

    expect(() =>
      verifyDashboardCsrfToken(
        token,
        {
          userId: "user_1",
          tenantId: "tenant_2",
          sessionId: "session_1",
        },
        { secret: testSecret, now: 1_001_000 },
      ),
    ).toThrowError(ApiError);
  });

  it("rejects expired csrf tokens", () => {
    const token = createDashboardCsrfToken(binding, {
      secret: testSecret,
      now: 1_000_000,
      expiresInSeconds: 10,
    });

    expect(() => verifyDashboardCsrfToken(token, binding, { secret: testSecret, now: 1_011_000 })).toThrowError(
      "CSRF token has expired.",
    );
  });
});
