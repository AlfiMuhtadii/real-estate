import { AIJobStatus, AIJobType, Prisma } from "@prisma/client";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";
import {
  inputHasDeduplicationKey,
  leadAiDeduplicationKey,
  queueForAiJobType,
} from "@/server/jobs/idempotency";
import {
  WORKER_PROVIDER,
  type EnqueueLeadAiJobInput,
  type EnqueueLeadAiJobsResult,
  type LeadAiJobType,
  type WorkerJobEnvelope,
} from "@/server/jobs/types";

const reusableJobStatuses = [AIJobStatus.QUEUED, AIJobStatus.RUNNING, AIJobStatus.SUCCESS] as const;

function assertLeadAiJobType(jobType: AIJobType): asserts jobType is LeadAiJobType {
  if (jobType !== AIJobType.LEAD_SCORING && jobType !== AIJobType.LEAD_SUMMARY) {
    throw new Error(`Unsupported lead AI job type: ${jobType}`);
  }
}

function leadAiJobInput(input: EnqueueLeadAiJobInput): WorkerJobEnvelope<{ jobType: LeadAiJobType }> {
  assertLeadAiJobType(input.jobType);
  const deduplicationKey = leadAiDeduplicationKey(input.tenantId, input.leadId, input.jobType);

  return {
    queue: queueForAiJobType(input.jobType),
    tenantId: input.tenantId,
    projectId: input.projectId,
    leadId: input.leadId,
    deduplicationKey,
    requestId: input.requestId ?? null,
    payload: {
      jobType: input.jobType,
    },
  };
}

export async function enqueueLeadAiJob(
  input: EnqueueLeadAiJobInput,
  client: PrismaClientLike = prisma,
) {
  assertLeadAiJobType(input.jobType);

  return client.$transaction(async (tx) => {
    const lead = await tx.lead.findFirst({
      where: {
        id: input.leadId,
        tenantId: input.tenantId,
        projectId: input.projectId,
      },
      select: { id: true },
    });

    if (!lead) {
      throw new Error("Lead does not belong to the tenant/project scope.");
    }

    const envelope = leadAiJobInput(input);
    const existingJobs = await tx.aIJob.findMany({
      where: {
        tenantId: input.tenantId,
        projectId: input.projectId,
        leadId: input.leadId,
        jobType: input.jobType,
        provider: WORKER_PROVIDER,
        status: { in: [...reusableJobStatuses] },
      },
      orderBy: { queuedAt: "desc" },
      select: {
        id: true,
        input: true,
      },
    });
    const existingJob = existingJobs.find((job) => inputHasDeduplicationKey(job.input, envelope.deduplicationKey));

    if (existingJob) {
      return existingJob;
    }

    return tx.aIJob.create({
      data: {
        tenantId: input.tenantId,
        projectId: input.projectId,
        leadId: input.leadId,
        jobType: input.jobType,
        status: AIJobStatus.QUEUED,
        provider: WORKER_PROVIDER,
        input: envelope as unknown as Prisma.InputJsonObject,
        attempts: 0,
      },
      select: {
        id: true,
        input: true,
      },
    });
  });
}

export async function enqueueLeadScoringAndSummaryJobs(
  tenantId: string,
  projectId: string,
  leadId: string,
  requestId?: string | null,
  client: PrismaClientLike = prisma,
): Promise<EnqueueLeadAiJobsResult> {
  const scoringJob = await enqueueLeadAiJob(
    {
      tenantId,
      projectId,
      leadId,
      jobType: AIJobType.LEAD_SCORING,
      requestId: requestId ?? null,
    },
    client,
  );
  const summaryJob = await enqueueLeadAiJob(
    {
      tenantId,
      projectId,
      leadId,
      jobType: AIJobType.LEAD_SUMMARY,
      requestId: requestId ?? null,
    },
    client,
  );

  return {
    scoringJobId: scoringJob.id,
    summaryJobId: summaryJob.id,
  };
}
