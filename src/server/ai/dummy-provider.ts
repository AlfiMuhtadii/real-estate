import type { LeadStatus } from "@prisma/client";

export type DummyLeadSignalInput = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  status: LeadStatus;
  interestCount: number;
  interactionCount: number;
};

export type DummyLeadScoreOutput = {
  provider: "dummy";
  score: number;
  signals: string[];
};

export type DummyLeadSummaryOutput = {
  provider: "dummy";
  summary: string;
};

export function scoreLeadWithDummyProvider(lead: DummyLeadSignalInput): DummyLeadScoreOutput {
  const signals: string[] = [];
  let score = 20;

  if (lead.email) {
    score += 15;
    signals.push("has_email");
  }

  if (lead.phone) {
    score += 20;
    signals.push("has_phone");
  }

  if (lead.message && lead.message.trim().length > 0) {
    score += 15;
    signals.push("has_message");
  }

  if (lead.interestCount > 0) {
    score += Math.min(20, lead.interestCount * 5);
    signals.push("unit_interest");
  }

  if (lead.interactionCount > 0) {
    score += Math.min(10, lead.interactionCount * 2);
    signals.push("showroom_activity");
  }

  return {
    provider: "dummy",
    score: Math.max(0, Math.min(100, score)),
    signals,
  };
}

export function summarizeLeadWithDummyProvider(lead: DummyLeadSignalInput): DummyLeadSummaryOutput {
  const contact = lead.phone ? "phone-ready" : lead.email ? "email-ready" : "contact-limited";
  const interest = lead.interestCount > 0 ? `${lead.interestCount} saved interest signals` : "no saved unit interest yet";
  const activity = lead.interactionCount > 0 ? `${lead.interactionCount} tracked showroom events` : "no tracked showroom events";

  return {
    provider: "dummy",
    summary: `${lead.name} is a ${contact} lead with ${interest} and ${activity}. Current status: ${lead.status}.`,
  };
}
