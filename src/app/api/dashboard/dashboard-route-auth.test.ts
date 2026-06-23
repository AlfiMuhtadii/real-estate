import { ApiError } from "@/lib/api/response";
import { requireDashboardAccess, requireDashboardAuth } from "@/lib/auth/dashboard-auth";
import { getDashboardProjectById, listDashboardProjects } from "@/lib/db/projects";
import { listDashboardUnits } from "@/lib/db/units";
import { listDashboardLeads } from "@/lib/db/leads";
import { getScenePayloadByProjectId } from "@/lib/db/scenes";
import { prisma } from "@/lib/db/prisma";
import { DASHBOARD_PERMISSIONS } from "@/lib/rbac/permissions";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getDashboardHealth } from "./health/db/route";
import { GET as getDashboardLeads } from "./leads/route";
import { GET as getDashboardProjectByIdRoute } from "./projects/[id]/route";
import { GET as getDashboardProjects } from "./projects/route";
import { GET as getDashboardScene } from "./scenes/[projectId]/route";
import { GET as getDashboardUnits } from "./units/route";

vi.mock("@/lib/auth/dashboard-auth", () => ({
  requireDashboardAccess: vi.fn(),
  requireDashboardAuth: vi.fn(),
}));

vi.mock("@/lib/db/projects", () => ({
  createDashboardProject: vi.fn(),
  getDashboardProjectById: vi.fn(),
  listDashboardProjects: vi.fn(),
  parseDashboardProjectCreateInput: vi.fn(),
  parseDashboardProjectUpdateInput: vi.fn(),
  updateDashboardProject: vi.fn(),
}));

vi.mock("@/lib/db/units", () => ({
  createDashboardUnit: vi.fn(),
  listDashboardUnits: vi.fn(),
  parseDashboardUnitCreateInput: vi.fn(),
  parseDashboardUnitUpdateInput: vi.fn(),
  updateDashboardUnit: vi.fn(),
}));

vi.mock("@/lib/db/leads", () => ({
  listDashboardLeads: vi.fn(),
  parseDashboardLeadStatusUpdateInput: vi.fn(),
  updateDashboardLeadStatus: vi.fn(),
}));

vi.mock("@/lib/db/scenes", () => ({
  getScenePayloadByProjectId: vi.fn(),
  parseDashboardSceneConfigUpdateInput: vi.fn(),
  updateDashboardSceneConfig: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    $queryRaw: vi.fn(),
  },
}));

const mockedRequireDashboardAccess = vi.mocked(requireDashboardAccess);
const mockedRequireDashboardAuth = vi.mocked(requireDashboardAuth);
const mockedListDashboardProjects = vi.mocked(listDashboardProjects);
const mockedGetDashboardProjectById = vi.mocked(getDashboardProjectById);
const mockedListDashboardUnits = vi.mocked(listDashboardUnits);
const mockedListDashboardLeads = vi.mocked(listDashboardLeads);
const mockedGetScenePayloadByProjectId = vi.mocked(getScenePayloadByProjectId);
const mockedQueryRaw = vi.mocked(prisma.$queryRaw);

const projectId = "10000000-0000-4000-8000-000000000501";

type ErrorEnvelope = {
  ok: false;
  data: null;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  requestId: string;
};

function request(path: string) {
  return new Request(`https://example.test${path}`);
}

async function expectDashboardError(response: Response, status: number, code: string) {
  const body = (await response.json()) as ErrorEnvelope;

  expect(response.status).toBe(status);
  expect(body).toMatchObject({
    ok: false,
    data: null,
    error: {
      code,
    },
  });
  expect(body.requestId).toEqual(expect.any(String));

  return body;
}

describe("dashboard route auth envelopes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns an UNAUTHORIZED envelope when project list auth is missing", async () => {
    mockedRequireDashboardAccess.mockRejectedValueOnce(
      new ApiError("UNAUTHORIZED", "Dashboard authentication is required.", 401, {
        expectedHeader: "x-gpa-dev-user-email",
      }),
    );

    const response = await getDashboardProjects(request("/api/dashboard/projects"));
    const body = await expectDashboardError(response, 401, "UNAUTHORIZED");

    expect(body.error.message).toBe("Dashboard authentication is required.");
    expect(body.error.details).toEqual({ expectedHeader: "x-gpa-dev-user-email" });
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.PROJECT_READ,
    );
    expect(mockedListDashboardProjects).not.toHaveBeenCalled();
  });

  it("returns an UNAUTHORIZED envelope when tenant membership is not active", async () => {
    mockedRequireDashboardAccess.mockRejectedValueOnce(
      new ApiError("UNAUTHORIZED", "Dashboard user is not active for this tenant.", 401),
    );

    const response = await getDashboardProjectByIdRoute(request(`/api/dashboard/projects/${projectId}`), {
      params: Promise.resolve({ id: projectId }),
    });
    const body = await expectDashboardError(response, 401, "UNAUTHORIZED");

    expect(body.error.message).toBe("Dashboard user is not active for this tenant.");
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.PROJECT_READ,
    );
    expect(mockedGetDashboardProjectById).not.toHaveBeenCalled();
  });

  it("returns a FORBIDDEN envelope when unit permission is missing", async () => {
    mockedRequireDashboardAccess.mockRejectedValueOnce(
      new ApiError("FORBIDDEN", "Dashboard permission is required.", 403, {
        requiredPermission: DASHBOARD_PERMISSIONS.UNIT_READ,
      }),
    );

    const response = await getDashboardUnits(request("/api/dashboard/units"));
    const body = await expectDashboardError(response, 403, "FORBIDDEN");

    expect(body.error.details).toEqual({ requiredPermission: DASHBOARD_PERMISSIONS.UNIT_READ });
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.UNIT_READ,
    );
    expect(mockedListDashboardUnits).not.toHaveBeenCalled();
  });

  it("returns a FORBIDDEN envelope when lead permission is missing", async () => {
    mockedRequireDashboardAccess.mockRejectedValueOnce(
      new ApiError("FORBIDDEN", "Dashboard permission is required.", 403, {
        requiredPermission: DASHBOARD_PERMISSIONS.LEAD_READ,
      }),
    );

    const response = await getDashboardLeads(request("/api/dashboard/leads"));
    const body = await expectDashboardError(response, 403, "FORBIDDEN");

    expect(body.error.details).toEqual({ requiredPermission: DASHBOARD_PERMISSIONS.LEAD_READ });
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.LEAD_READ,
    );
    expect(mockedListDashboardLeads).not.toHaveBeenCalled();
  });

  it("returns a FORBIDDEN envelope when scene permission is missing", async () => {
    mockedRequireDashboardAccess.mockRejectedValueOnce(
      new ApiError("FORBIDDEN", "Dashboard permission is required.", 403, {
        requiredPermission: DASHBOARD_PERMISSIONS.SCENE_READ,
      }),
    );

    const response = await getDashboardScene(request(`/api/dashboard/scenes/${projectId}`), {
      params: Promise.resolve({ projectId }),
    });
    const body = await expectDashboardError(response, 403, "FORBIDDEN");

    expect(body.error.details).toEqual({ requiredPermission: DASHBOARD_PERMISSIONS.SCENE_READ });
    expect(mockedRequireDashboardAccess).toHaveBeenCalledWith(
      expect.any(Request),
      DASHBOARD_PERMISSIONS.SCENE_READ,
    );
    expect(mockedGetScenePayloadByProjectId).not.toHaveBeenCalled();
  });

  it("returns an UNAUTHORIZED envelope on dashboard DB health auth failure", async () => {
    mockedRequireDashboardAuth.mockRejectedValueOnce(
      new ApiError("UNAUTHORIZED", "Dashboard signed session is required.", 401),
    );

    const response = await getDashboardHealth(request("/api/dashboard/health/db"));
    const body = await expectDashboardError(response, 401, "UNAUTHORIZED");

    expect(body.error.message).toBe("Dashboard signed session is required.");
    expect(mockedRequireDashboardAuth).toHaveBeenCalledWith(expect.any(Request));
    expect(mockedQueryRaw).not.toHaveBeenCalled();
  });
});
