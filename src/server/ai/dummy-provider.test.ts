import { LeadStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { scoreLeadWithDummyProvider, summarizeLeadWithDummyProvider } from "@/server/ai/dummy-provider";

describe("dummy AI provider", () => {
  it("returns deterministic score and summary without external calls", () => {
    const lead = {
      id: "lead_1",
      name: "Bapak Demo Lead",
      email: "lead@example.test",
      phone: "+6280000000000",
      message: "Saya tertarik dengan unit sky suite.",
      status: LeadStatus.NEW,
      interestCount: 2,
      interactionCount: 3,
    };

    expect(scoreLeadWithDummyProvider(lead)).toEqual({
      provider: "dummy",
      score: 86,
      signals: ["has_email", "has_phone", "has_message", "unit_interest", "showroom_activity"],
    });
    expect(summarizeLeadWithDummyProvider(lead)).toEqual({
      provider: "dummy",
      summary:
        "Bapak Demo Lead is a phone-ready lead with 2 saved interest signals and 3 tracked showroom events. Current status: NEW.",
    });
  });
});
