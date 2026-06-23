import { AIJobStatus, AIJobType } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { enqueueLeadAiJob } from "@/server/jobs/lead-ai-jobs";
import { leadAiDeduplicationKey } from "@/server/jobs/idempotency";
import type { PrismaClientLike } from "@/lib/db/prisma";

const tenantId = "tenant_1";
const projectId = "10000000-0000-4000-8000-000000000101";
const leadId = "10000000-0000-4000-8000-000000000901";

describe("lead AI job enqueueing", () => {
  it("reuses queued jobs with the same deduplication key", async () => {
    const deduplicationKey = leadAiDeduplicationKey(tenantId, leadId, AIJobType.LEAD_SCORING);
    const operations: string[] = [];
    const tx = {
      lead: {
        findFirst: async () => {
          operations.push("lead.findFirst");
          return { id: leadId };
        },
      },
      aIJob: {
        findMany: async () => {
          operations.push("aIJob.findMany");
          return [
            {
              id: "job_existing",
              input: { deduplicationKey },
            },
          ];
        },
        create: async () => {
          operations.push("aIJob.create");
          return { id: "job_created", input: null };
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const job = await enqueueLeadAiJob(
      {
        tenantId,
        projectId,
        leadId,
        jobType: AIJobType.LEAD_SCORING,
        requestId: "req_1",
      },
      client,
    );

    expect(job.id).toBe("job_existing");
    expect(operations).toEqual(["lead.findFirst", "aIJob.findMany"]);
  });

  it("creates a queued dummy AI job when no matching reusable job exists", async () => {
    const operations: string[] = [];
    const tx = {
      lead: {
        findFirst: async () => {
          operations.push("lead.findFirst");
          return { id: leadId };
        },
      },
      aIJob: {
        findMany: async () => {
          operations.push("aIJob.findMany");
          return [];
        },
        create: async (args: unknown) => {
          operations.push("aIJob.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId,
                projectId,
                leadId,
                jobType: AIJobType.LEAD_SUMMARY,
                status: AIJobStatus.QUEUED,
                provider: "dummy",
                attempts: 0,
              }),
            }),
          );
          return { id: "job_created", input: null };
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const job = await enqueueLeadAiJob(
      {
        tenantId,
        projectId,
        leadId,
        jobType: AIJobType.LEAD_SUMMARY,
      },
      client,
    );

    expect(job.id).toBe("job_created");
    expect(operations).toEqual(["lead.findFirst", "aIJob.findMany", "aIJob.create"]);
  });
});
