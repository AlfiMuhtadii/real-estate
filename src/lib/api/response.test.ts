import { describe, expect, it } from "vitest";
import { createErrorEnvelope, createOkEnvelope } from "@/lib/api/response";

describe("API response envelope", () => {
  it("builds an ok envelope with requestId", () => {
    expect(createOkEnvelope({ value: 1 }, "req_123")).toEqual({
      ok: true,
      data: { value: 1 },
      error: null,
      requestId: "req_123",
    });
  });

  it("builds an error envelope with stable error code", () => {
    expect(
      createErrorEnvelope(
        {
          code: "VALIDATION_ERROR",
          message: "Invalid payload.",
        },
        "req_456",
      ),
    ).toEqual({
      ok: false,
      data: null,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid payload.",
      },
      requestId: "req_456",
    });
  });
});
