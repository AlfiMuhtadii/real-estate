import { beforeEach, describe, expect, it } from "vitest";
import {
  readGuardedPublicJsonBody,
  resetPublicAbuseGuardForTests,
} from "@/lib/security/public-abuse-guard";

function jsonRequest(body: unknown, headers: HeadersInit = {}) {
  return new Request("https://example.test/api/public/projects/demo/leads", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": "vitest",
      "x-forwarded-for": "203.0.113.10",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

describe("public abuse guard", () => {
  beforeEach(() => {
    resetPublicAbuseGuardForTests();
  });

  it("rejects non-json public POST bodies", async () => {
    const request = new Request("https://example.test/api/public/projects/demo/leads", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "not json",
    });

    await expect(readGuardedPublicJsonBody(request, { maxBytes: 1024 })).rejects.toMatchObject({
      code: "UNSUPPORTED_MEDIA_TYPE",
      status: 415,
    });
  });

  it("rejects oversized payloads by content-length", async () => {
    await expect(
      readGuardedPublicJsonBody(jsonRequest({ ok: true }, { "content-length": "2048" }), {
        maxBytes: 1024,
      }),
    ).rejects.toMatchObject({
      code: "PAYLOAD_TOO_LARGE",
      status: 413,
    });
  });

  it("rejects filled honeypot fields", async () => {
    await expect(
      readGuardedPublicJsonBody(jsonRequest({ name: "Lead", website: "https://spam.test" }), {
        maxBytes: 1024,
        honeypotFields: ["website"],
      }),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      status: 400,
    });
  });

  it("rate limits repeated public POST requests by client and path", async () => {
    const options = {
      maxBytes: 1024,
      rateLimit: {
        namespace: "test",
        max: 1,
        windowMs: 60_000,
      },
      now: () => 1_000,
    };

    await expect(readGuardedPublicJsonBody(jsonRequest({ ok: true }), options)).resolves.toEqual({
      ok: true,
    });
    await expect(readGuardedPublicJsonBody(jsonRequest({ ok: true }), options)).rejects.toMatchObject({
      code: "RATE_LIMITED",
      status: 429,
    });
  });
});
