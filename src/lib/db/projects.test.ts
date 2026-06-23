import type { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { getPublicProjectBySlug } from "@/lib/db/projects";

describe("project repository", () => {
  it("scopes public project lookup by tenant and slug", async () => {
    const calls: unknown[] = [];
    const client = {
      project: {
        findFirst: async (args: unknown) => {
          calls.push(args);
          return null;
        },
      },
    } as unknown as PrismaClient;

    await getPublicProjectBySlug("tenant_1", "demo-project", client);

    expect(calls).toEqual([
      expect.objectContaining({
        where: {
          tenantId: "tenant_1",
          slug: "demo-project",
          status: "PUBLISHED",
        },
      }),
    ]);
  });
});
