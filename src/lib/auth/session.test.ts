import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/response";
import {
  DASHBOARD_SESSION_COOKIE_NAME,
  DASHBOARD_SESSION_SECRET_ENV,
  createDashboardSessionToken,
  getDashboardSessionSecret,
  readDashboardSession,
  verifyDashboardSessionToken,
} from "@/lib/auth/session";

const testSecret = "test-dashboard-session-secret-at-least-32-bytes";

describe("dashboard signed sessions", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("creates and verifies a normalized signed session token", () => {
    const { token, claims } = createDashboardSessionToken(
      {
        userId: "user_1",
        email: "Admin@Example.Test",
        tenantSlug: "Tenant-One",
        sessionId: "session_1",
        expiresInSeconds: 60,
      },
      { secret: testSecret, now: 1_000_000 },
    );

    const verified = verifyDashboardSessionToken(token, { secret: testSecret, now: 1_001_000 });

    expect(claims).toMatchObject({
      sub: "user_1",
      email: "admin@example.test",
      sid: "session_1",
      tenantSlug: "tenant-one",
    });
    expect(verified).toEqual(claims);
  });

  it("rejects tampered signed session tokens", () => {
    const { token } = createDashboardSessionToken(
      {
        userId: "user_1",
        email: "admin@example.test",
        sessionId: "session_1",
      },
      { secret: testSecret, now: 1_000_000 },
    );
    const tamperedToken = token.replace(/\.[^.]+$/, ".invalid-signature");

    expect(() => verifyDashboardSessionToken(tamperedToken, { secret: testSecret, now: 1_001_000 })).toThrowError(
      ApiError,
    );
  });

  it("rejects expired signed session tokens", () => {
    const { token } = createDashboardSessionToken(
      {
        userId: "user_1",
        email: "admin@example.test",
        sessionId: "session_1",
        expiresInSeconds: 10,
      },
      { secret: testSecret, now: 1_000_000 },
    );

    expect(() => verifyDashboardSessionToken(token, { secret: testSecret, now: 1_011_000 })).toThrowError(
      "Dashboard session has expired.",
    );
  });

  it("reads signed sessions from bearer authorization or cookie headers", () => {
    const { token } = createDashboardSessionToken(
      {
        userId: "user_1",
        email: "admin@example.test",
        sessionId: "session_1",
      },
      { secret: testSecret, now: 1_000_000 },
    );
    const bearerRequest = new Request("https://example.test/api/dashboard/projects", {
      headers: { authorization: `Bearer ${token}` },
    });
    const cookieRequest = new Request("https://example.test/api/dashboard/projects", {
      headers: { cookie: `${DASHBOARD_SESSION_COOKIE_NAME}=${encodeURIComponent(token)}` },
    });

    expect(readDashboardSession(bearerRequest, { secret: testSecret, now: 1_001_000 })?.sid).toBe("session_1");
    expect(readDashboardSession(cookieRequest, { secret: testSecret, now: 1_001_000 })?.sid).toBe("session_1");
  });

  it("rejects malformed session cookie encoding", () => {
    const cookieRequest = new Request("https://example.test/api/dashboard/projects", {
      headers: { cookie: `${DASHBOARD_SESSION_COOKIE_NAME}=%E0%A4%A` },
    });

    expect(() => readDashboardSession(cookieRequest, { secret: testSecret, now: 1_001_000 })).toThrowError(ApiError);
  });

  it("rejects missing, short, or default production session secrets", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv(DASHBOARD_SESSION_SECRET_ENV, "");

    expect(() => getDashboardSessionSecret()).toThrowError(ApiError);

    vi.stubEnv(DASHBOARD_SESSION_SECRET_ENV, "short");
    expect(() => getDashboardSessionSecret()).toThrowError(ApiError);

    vi.stubEnv(
      DASHBOARD_SESSION_SECRET_ENV,
      "local-dev-only-dashboard-session-secret-replace-before-production",
    );
    expect(() => getDashboardSessionSecret()).toThrowError(ApiError);

    const productionSecret = "prod-auth-secret-value-abcdefghijklmnopqrstuvwxyz-1234567890";
    vi.stubEnv(DASHBOARD_SESSION_SECRET_ENV, productionSecret);
    expect(getDashboardSessionSecret()).toBe(productionSecret);
  });
});
