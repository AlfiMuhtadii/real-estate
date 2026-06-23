import { describe, expect, it } from "vitest";
import type { PrismaClientLike } from "@/lib/db/prisma";
import { getPublicProjectGalleryById, toPublicGalleryDetail } from "@/lib/db/galleries";

describe("public gallery services", () => {
  it("returns public gallery detail with sorted media item DTOs", () => {
    const gallery = toPublicGalleryDetail({
      id: "gallery_1",
      projectId: "project_1",
      slug: "showroom-gallery",
      title: "Showroom Gallery",
      description: "Gallery",
      items: [
        {
          id: "item_1",
          title: "Grand Living",
          caption: "Living room",
          sortOrder: 1,
          mediaAsset: {
            id: "media_1",
            type: "IMAGE",
            url: "/demo/grand-living.jpg",
            mimeType: "image/jpeg",
            title: "Grand Living",
            altText: "Grand Living placeholder asset",
            metadata: { visibility: "public" },
            variants: [
              {
                id: "variant_1",
                name: "thumbnail",
                width: 640,
                height: 420,
                url: "/demo/thumbs/grand-living.jpg",
                mimeType: "image/jpeg",
              },
            ],
          },
        },
      ],
    });

    expect(gallery).toEqual({
      id: "gallery_1",
      projectId: "project_1",
      slug: "showroom-gallery",
      title: "Showroom Gallery",
      description: "Gallery",
      items: [
        {
          id: "item_1",
          title: "Grand Living",
          caption: "Living room",
          sortOrder: 1,
          media: {
            id: "media_1",
            type: "IMAGE",
            url: "/demo/grand-living.jpg",
            mimeType: "image/jpeg",
            title: "Grand Living",
            altText: "Grand Living placeholder asset",
            variants: [
              {
                id: "variant_1",
                name: "thumbnail",
                width: 640,
                height: 420,
                url: "/demo/thumbs/grand-living.jpg",
                mimeType: "image/jpeg",
              },
            ],
          },
        },
      ],
    });
    expect(gallery).not.toHaveProperty("tenantId");
  });

  it("filters private media items out of public gallery detail", () => {
    const gallery = toPublicGalleryDetail({
      id: "gallery_1",
      projectId: "project_1",
      slug: "showroom-gallery",
      title: "Showroom Gallery",
      description: "Gallery",
      items: [
        {
          id: "public_item",
          title: "Public",
          caption: null,
          sortOrder: 1,
          mediaAsset: {
            id: "public_media",
            type: "IMAGE",
            url: "/uploads/local/public.jpg",
            mimeType: "image/jpeg",
            title: "Public",
            altText: null,
            metadata: { visibility: "public" },
            variants: [],
          },
        },
        {
          id: "private_item",
          title: "Private",
          caption: null,
          sortOrder: 2,
          mediaAsset: {
            id: "private_media",
            type: "IMAGE",
            url: "/uploads/local/private.jpg",
            mimeType: "image/jpeg",
            title: "Private",
            altText: null,
            metadata: { visibility: "private" },
            variants: [],
          },
        },
      ],
    }, "sky-villa");

    expect(gallery.items).toHaveLength(1);
    expect(gallery.items[0]).toMatchObject({
      id: "public_item",
      media: {
        id: "public_media",
        url: "/api/public/projects/sky-villa/media/public_media",
      },
    });
  });

  it("scopes gallery detail by tenant and project", async () => {
    const calls: unknown[] = [];
    const client = {
      gallery: {
        findFirst: async (args: unknown) => {
          calls.push(args);
          return null;
        },
      },
    } as unknown as PrismaClientLike;

    await getPublicProjectGalleryById("tenant_1", "project_1", "gallery_1", undefined, client);

    expect(calls[0]).toEqual(
      expect.objectContaining({
        where: {
          id: "gallery_1",
          tenantId: "tenant_1",
          projectId: "project_1",
        },
      }),
    );
  });
});
