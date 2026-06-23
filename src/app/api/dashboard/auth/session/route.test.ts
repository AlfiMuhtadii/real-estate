import { ApiError } from "@/lib/api/response";
import { DASHBOARD_SESSION_COOKIE_NAME } from "@/lib/auth/session";
import {
  issueDashboardSession,
  parseDashboardLoginInput,
  readDashboardLoginJsonBody,
} from "@/lib/auth/dashboard-login";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

vi.mock("@/lib/auth/dashboard-login", () => ({
  issueDashboardSession: vi.fn(),
  parseDashboardLoginInput: vi.fn(),
  readDashboardLoginJsonBody: vi.fn(),
}));

const mockedReadBody = vi.mocked(readDashboardLoginJsonBody);
const mockedParseInput = vi.mocked(parseDashboardLoginInput);
const mockedIssueSession = vi.mocked(issueDashboardSession);

function request() {
  return new Request("https://example.test/api/dashboard/auth/session", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": "vitest",
    },
    body: JSON.stringify({
      email: "admin@gpatheluxury.example",
      password: "DemoAdmin123!",
    }),
  });
}

describe("POST /api/dashboard/auth/session", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("issues a dashboard session envelope and HttpOnly cookie", async () => {
    mockedReadBody.mockResolvedValue({
      email: "admin@gpatheluxury.example",
      password: "DemoAdmin123!",
    });
    mockedParseInput.mockReturnValue({
      email: "admin@gpatheluxury.example",
      password: "DemoAdmin123!",
      tenantSlug: null,
    });
    mockedIssueSession.mockResolvedValue({
      user: {
        email: "admin@gpatheluxury.example",
        name: "Admin Demo",
      },
      tenant: {
        slug: "gpa-the-luxury-demo",
        name: "Gpa The Luxury Demo",
      },
      role: {
        slug: "owner",
        name: "Owner",
      },
      permissions: ["project:read"],
      session: {
        tokenType: "Bearer",
        accessToken: "signed-session-token",
        csrfToken: "signed-csrf-token",
        issuedAt: "1970-01-01T00:16:40.000Z",
        expiresAt: "1970-01-01T08:16:40.000Z",
        expiresInSeconds: 28_800,
      },
    });

    const response = await POST(request());
    const body = (await response.json()) as { ok: boolean; data: { session: { csrfToken: string } } };

    expect(response.status).toBe(201);
    expect(body.ok).toBe(true);
    expect(body.data.session.csrfToken).toBe("signed-csrf-token");
    expect(response.headers.get("set-cookie")).toContain(`${DASHBOARD_SESSION_COOKIE_NAME}=signed-session-token`);
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    expect(response.headers.get("set-cookie")).toContain("SameSite=lax");
  });

  it("returns a stable error envelope for invalid credentials", async () => {
    mockedReadBody.mockResolvedValue({
      email: "admin@gpatheluxury.example",
      password: "wrong-password",
    });
    mockedParseInput.mockReturnValue({
      email: "admin@gpatheluxury.example",
      password: "wrong-password",
      tenantSlug: null,
    });
    mockedIssueSession.mockRejectedValue(new ApiError("UNAUTHORIZED", "Invalid dashboard credentials.", 401));

    const response = await POST(request());
    const body = (await response.json()) as { ok: boolean; error: { code: string } };

    expect(response.status).toBe(401);
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe("UNAUTHORIZED");
  });
});
