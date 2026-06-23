import { AIJobStatus, AIJobType, ConsentType, LeadEventType, LeadStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { processLeadAiJob } from "@/server/workers/lead-ai-worker";
import type { PrismaClientLike } from "@/lib/db/prisma";

const tenantId = "tenant_1";
const projectId = "10000000-0000-4000-8000-000000000101";
const leadId = "10000000-0000-4000-8000-000000000901";
const aiJobId = "10000000-0000-4000-8000-000000001801";

function leadRecord() {
  return {
    id: leadId,
    tenantId,
    projectId,
    name: "Bapak Demo Lead",
    email: "lead@example.test",
    phone: "+6280000000000",
    message: "Interested in sky suite.",
    status: LeadStatus.NEW,
    interests: [{ id: "interest_1" }],
    interactionEvents: [{ id: "event_1" }],
  };
}

describe("lead AI worker", () => {
  it("processes queued lead scoring jobs with consent and records output", async () => {
    const operations: string[] = [];
    const tx = {
      aIJob: {
        findFirst: async () => {
          operations.push("aIJob.findFirst");
          return {
            id: aiJobId,
            tenantId,
            projectId,
            leadId,
            jobType: AIJobType.LEAD_SCORING,
            status: AIJobStatus.QUEUED,
            attempts: 0,
          };
        },
        update: async (args: { data: Record<string, unknown> }) => {
          operations.push("aIJob.update");
          if (args.data.status === AIJobStatus.SUCCESS) {
            expect(args.data.output).toEqual(expect.objectContaining({ provider: "dummy", score: expect.any(Number) }));
          }
          return { id: aiJobId, status: args.data.status, attempts: 1, output: args.data.output ?? null };
        },
      },
      consentRecord: {
        findFirst: async (args: unknown) => {
          operations.push("consentRecord.findFirst");
          expect(args).toEqual(
            expect.objectContaining({
              where: expect.objectContaining({
                tenantId,
                leadId,
                consentType: ConsentType.AI_PROCESSING,
                granted: true,
              }),
            }),
          );
          return { id: "consent_1" };
        },
      },
      lead: {
        findFirst: async () => {
          operations.push("lead.findFirst");
          return leadRecord();
        },
        update: async (args: unknown) => {
          operations.push("lead.update");
          expect(args).toEqual(expect.objectContaining({ data: expect.objectContaining({ score: expect.any(Number) }) }));
          return { id: leadId };
        },
      },
      leadEvent: {
        create: async (args: unknown) => {
          operations.push("leadEvent.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId,
                leadId,
                eventType: LeadEventType.AI_SUMMARY_CREATED,
              }),
            }),
          );
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const result = await processLeadAiJob(aiJobId, client);

    expect(result.status).toBe(AIJobStatus.SUCCESS);
    expect(operations).toEqual([
      "aIJob.findFirst",
      "aIJob.update",
      "lead.findFirst",
      "consentRecord.findFirst",
      "lead.update",
      "leadEvent.create",
      "aIJob.update",
    ]);
  });

  it("cancels queued AI jobs when AI processing consent is missing", async () => {
    const tx = {
      aIJob: {
        findFirst: async () => ({
          id: aiJobId,
          tenantId,
          projectId,
          leadId,
          jobType: AIJobType.LEAD_SUMMARY,
          status: AIJobStatus.QUEUED,
          attempts: 0,
        }),
        update: async (args: { data: Record<string, unknown> }) => ({
          id: aiJobId,
          status: args.data.status,
          attempts: 1,
          errorMessage: args.data.errorMessage ?? null,
        }),
      },
      lead: {
        findFirst: async () => leadRecord(),
      },
      consentRecord: {
        findFirst: async () => null,
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const result = await processLeadAiJob(aiJobId, client);

    expect(result).toEqual(
      expect.objectContaining({
        status: AIJobStatus.CANCELLED,
        errorMessage: "AI processing consent is missing.",
      }),
    );
  });
});
