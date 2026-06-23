import { describe, expect, it } from "vitest";
import { getHealthStatus } from "./health";

describe("getHealthStatus", () => {
  it("returns deterministic health metadata", () => {
    const status = getHealthStatus(new Date("2026-06-20T00:00:00.000Z"));

    expect(status).toEqual({
      service: "gpa-the-luxury",
      status: "ok",
      timestamp: "2026-06-20T00:00:00.000Z"
    });
  });
});
