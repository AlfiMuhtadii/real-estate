import { describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/response";
import {
  MEDIA_VISIBILITY,
  getMediaVisibility,
  isPublicMediaMetadata,
  normalizeMediaVisibilityMetadata,
  parseMediaVisibility,
} from "@/lib/security/media-visibility";

describe("media visibility policy helpers", () => {
  it("defaults missing media visibility to private", () => {
    expect(getMediaVisibility(null)).toBe(MEDIA_VISIBILITY.PRIVATE);
    expect(getMediaVisibility({ usage: "gallery" })).toBe(MEDIA_VISIBILITY.PRIVATE);
    expect(normalizeMediaVisibilityMetadata({ usage: "gallery" })).toEqual({
      usage: "gallery",
      visibility: "private",
    });
  });

  it("accepts explicit public and private visibility values", () => {
    expect(parseMediaVisibility("public")).toBe(MEDIA_VISIBILITY.PUBLIC);
    expect(parseMediaVisibility("PRIVATE")).toBe(MEDIA_VISIBILITY.PRIVATE);
    expect(isPublicMediaMetadata({ visibility: "public" })).toBe(true);
    expect(isPublicMediaMetadata({ visibility: "private" })).toBe(false);
  });

  it("rejects unsupported media visibility values", () => {
    expect(() => parseMediaVisibility("internal")).toThrow(ApiError);
    expect(() => normalizeMediaVisibilityMetadata({ visibility: "tenant_only" })).toThrow(ApiError);
  });
});
