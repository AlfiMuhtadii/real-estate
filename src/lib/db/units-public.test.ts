import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import type { PrismaClientLike } from "@/lib/db/prisma";
import { getPublicProjectUnitById, listPublicProjectUnits, toPublicUnitDetail } from "@/lib/db/units";

describe("public unit services", () => {
  it("lists only public units for a tenant-scoped published project", async () => {
    const calls: unknown[] = [];
    const client = {
      unit: {
        findMany: async (args: unknown) => {
          calls.push(args);
          return [
            {
              id: "unit_1",
              projectId: "project_1",
              code: "A-2801",
              name: "Sky Signature Suite",
              description: "Private suite",
              status: "AVAILABLE",
              bedrooms: 3,
              bathrooms: new Prisma.Decimal("3.5"),
              floor: 28,
              building: "Tower A",
              areaSqm: new Prisma.Decimal("238.50"),
              priceAmount: new Prisma.Decimal("18500000000"),
              currency: "IDR",
            },
          ];
        },
      },
    } as unknown as PrismaClientLike;

    const units = await listPublicProjectUnits("tenant_1", "project_1", client);

    expect(calls[0]).toEqual(
      expect.objectContaining({
        where: {
          tenantId: "tenant_1",
          projectId: "project_1",
          status: { not: "HIDDEN" },
        },
      }),
    );
    expect(units).toEqual([
      expect.objectContaining({
        id: "unit_1",
        projectId: "project_1",
        bathrooms: "3.5",
        areaSqm: "238.5",
        priceAmount: "18500000000",
      }),
    ]);
  });

  it("returns public unit detail with rooms and gallery references", async () => {
    const detail = toPublicUnitDetail({
      id: "unit_1",
      projectId: "project_1",
      code: "A-2801",
      name: "Sky Signature Suite",
      description: "Private suite",
      status: "AVAILABLE",
      bedrooms: 3,
      bathrooms: new Prisma.Decimal("3.5"),
      floor: 28,
      building: "Tower A",
      areaSqm: new Prisma.Decimal("238.50"),
      priceAmount: new Prisma.Decimal("18500000000"),
      currency: "IDR",
      property: {
        id: "property_1",
        name: "Tower A",
        slug: "tower-a",
      },
      rooms: [
        {
          id: "room_1",
          unitId: "unit_1",
          slug: "grand-living",
          name: "Grand Living",
          roomType: "living",
          description: null,
          floor: 28,
          areaSqm: new Prisma.Decimal("80.00"),
          displayOrder: 1,
        },
      ],
      sceneHotspots: [
        {
          id: "hotspot_1",
          roomId: "room_1",
          galleryId: "gallery_1",
          label: "Grand Living",
          kind: "room_gallery",
          position: { x: 1, y: 2, z: 3 },
          payload: { panel: "gallery" },
          sortOrder: 1,
          gallery: {
            id: "gallery_1",
            slug: "showroom-gallery",
            title: "Showroom Gallery",
            description: "Gallery",
          },
        },
      ],
    } as Parameters<typeof toPublicUnitDetail>[0]);

    expect(detail).toMatchObject({
      id: "unit_1",
      rooms: [{ id: "room_1", areaSqm: "80" }],
      galleries: [{ id: "gallery_1", slug: "showroom-gallery" }],
      hotspots: [{ id: "hotspot_1", galleryId: "gallery_1" }],
    });
    expect(detail).not.toHaveProperty("tenantId");
  });

  it("scopes public unit detail by tenant, project, unit, and visible status", async () => {
    const calls: unknown[] = [];
    const client = {
      unit: {
        findFirst: async (args: unknown) => {
          calls.push(args);
          return null;
        },
      },
    } as unknown as PrismaClientLike;

    await getPublicProjectUnitById("tenant_1", "project_1", "unit_1", client);

    expect(calls[0]).toEqual(
      expect.objectContaining({
        where: {
          id: "unit_1",
          tenantId: "tenant_1",
          projectId: "project_1",
          status: { not: "HIDDEN" },
        },
      }),
    );
  });
});
