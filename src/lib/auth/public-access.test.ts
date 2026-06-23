import type { PrismaClientLike } from "@/lib/db/prisma";
import { describe, expect, it } from "vitest";
import { requirePublicProjectAccess } from "@/lib/auth/public-access";

describe("public project access guard", () => {
  it("validates public slugs before resolving tenant/project access", async () => {
    await expect(requirePublicProjectAccess("../draft-project")).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      status: 400,
    });
  });

  it("resolves the demo tenant server-side and requires a published project", async () => {
    const calls: unknown[] = [];
    const client = {
      tenant: {
        findUnique: async () => ({
          id: "tenant_1",
          slug: "gpa-the-luxury-demo",
          name: "Demo Tenant",
        }),
      },
      project: {
        findFirst: async (args: unknown) => {
          calls.push(args);
          return {
            id: "project_1",
            name: "Demo",
            slug: "demo-project",
            status: "PUBLISHED",
            shortDescription: null,
            longDescription: null,
            locationName: null,
            city: null,
            country: "Indonesia",
            currency: "IDR",
            brandName: null,
            publishedAt: new Date("2026-06-20T00:00:00.000Z"),
            createdAt: new Date("2026-06-20T00:00:00.000Z"),
            updatedAt: new Date("2026-06-20T00:00:00.000Z"),
          };
        },
      },
    } as unknown as PrismaClientLike;

    const access = await requirePublicProjectAccess("Demo-Project", client);

    expect(access).toMatchObject({
      tenantId: "tenant_1",
      tenantSlug: "gpa-the-luxury-demo",
      project: {
        id: "project_1",
        slug: "demo-project",
      },
    });
    expect(calls[0]).toEqual(
      expect.objectContaining({
        where: {
          tenantId: "tenant_1",
          slug: "demo-project",
          status: "PUBLISHED",
        },
      }),
    );
  });

  it("rejects access when the project is not published", async () => {
    const calls: unknown[] = [];
    const client = {
      tenant: {
        findUnique: async () => ({
          id: "tenant_1",
          slug: "gpa-the-luxury-demo",
          name: "Demo Tenant",
        }),
      },
      project: {
        findFirst: async (args: unknown) => {
          calls.push(args);
          return null;
        },
      },
    } as unknown as PrismaClientLike;

    await expect(requirePublicProjectAccess("draft-project", client)).rejects.toMatchObject({
      code: "PROJECT_NOT_FOUND",
      status: 404,
    });
    expect(calls[0]).toEqual(
      expect.objectContaining({
        where: {
          tenantId: "tenant_1",
          slug: "draft-project",
          status: "PUBLISHED",
        },
      }),
    );
  });
});
