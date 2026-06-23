import { AIJobStatus, AIJobType, ConsentType, LeadEventType, Prisma } from "@prisma/client";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";
import {
  scoreLeadWithDummyProvider,
  summarizeLeadWithDummyProvider,
  type DummyLeadSignalInput,
} from "@/server/ai/dummy-provider";
import { WORKER_MAX_ATTEMPTS, WORKER_PROVIDER, WorkerProcessingError } from "@/server/jobs/types";

const leadForAiSelect = {
  id: true,
  tenantId: true,
  projectId: true,
  name: true,
  email: true,
  phone: true,
  message: true,
  status: true,
  interests: {
    select: { id: true },
  },
  interactionEvents: {
    select: { id: true },
  },
} satisfies Prisma.LeadSelect;

type LeadForAi = Prisma.LeadGetPayload<{ select: typeof leadForAiSelect }>;

function toDummyLeadInput(lead: LeadForAi): DummyLeadSignalInput {
  return {
    id: lead.id,
    name: lead.name,
    email: lead.email,
    phone: lead.phone,
    message: lead.message,
    status: lead.status,
    interestCount: lead.interests.length,
    interactionCount: lead.interactionEvents.length,
  };
}

async function hasAiProcessingConsent(tx: Prisma.TransactionClient, tenantId: string, leadId: string) {
  const consent = await tx.consentRecord.findFirst({
    where: {
      tenantId,
      leadId,
      consentType: ConsentType.AI_PROCESSING,
      granted: true,
      revokedAt: null,
    },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  return Boolean(consent);
}

async function markAiJobFailure(
  tx: Prisma.TransactionClient,
  aiJobId: string,
  error: unknown,
  attempts: number,
) {
  const workerError =
    error instanceof WorkerProcessingError
      ? error
      : new WorkerProcessingError("WORKER_ERROR", "Unexpected AI worker error.", true);
  const nextStatus =
    workerError.code === "AI_CONSENT_MISSING"
      ? AIJobStatus.CANCELLED
      : workerError.retryable && attempts < WORKER_MAX_ATTEMPTS
        ? AIJobStatus.QUEUED
        : AIJobStatus.FAILED;

  return tx.aIJob.update({
    where: { id: aiJobId },
    data: {
      status: nextStatus,
      errorMessage: workerError.message,
      finishedAt: nextStatus === AIJobStatus.QUEUED ? null : new Date(),
    },
    select: { id: true, status: true, attempts: true, errorMessage: true },
  });
}

export async function processLeadAiJob(aiJobId: string, client: PrismaClientLike = prisma) {
  return client.$transaction(async (tx) => {
    const job = await tx.aIJob.findFirst({
      where: {
        id: aiJobId,
        provider: WORKER_PROVIDER,
      },
      select: {
        id: true,
        tenantId: true,
        projectId: true,
        leadId: true,
        jobType: true,
        status: true,
        attempts: true,
      },
    });

    if (!job) {
      throw new WorkerProcessingError("AI_JOB_NOT_FOUND", "AI job was not found.", false);
    }

    if (job.status === AIJobStatus.SUCCESS || job.status === AIJobStatus.CANCELLED) {
      return job;
    }

    if (job.status !== AIJobStatus.QUEUED) {
      throw new WorkerProcessingError("AI_JOB_NOT_QUEUED", "AI job is not queued.", false);
    }

    const attempts = job.attempts + 1;

    await tx.aIJob.update({
      where: { id: job.id },
      data: {
        status: AIJobStatus.RUNNING,
        attempts,
        startedAt: new Date(),
        errorMessage: null,
      },
      select: { id: true },
    });

    try {
      if (!job.projectId || !job.leadId) {
        throw new WorkerProcessingError("AI_JOB_SCOPE_INVALID", "AI job is missing project or lead scope.", false);
      }

      const lead = await tx.lead.findFirst({
        where: {
          id: job.leadId,
          tenantId: job.tenantId,
          projectId: job.projectId,
        },
        select: leadForAiSelect,
      });

      if (!lead) {
        throw new WorkerProcessingError("LEAD_NOT_FOUND", "Lead was not found for AI processing.", false);
      }

      if (!(await hasAiProcessingConsent(tx, job.tenantId, lead.id))) {
        throw new WorkerProcessingError("AI_CONSENT_MISSING", "AI processing consent is missing.", false);
      }

      const leadInput = toDummyLeadInput(lead);

      if (job.jobType === AIJobType.LEAD_SCORING) {
        const output = scoreLeadWithDummyProvider(leadInput);

        await tx.lead.update({
          where: { id: lead.id },
          data: { score: output.score },
          select: { id: true },
        });
        await tx.leadEvent.create({
          data: {
            tenantId: job.tenantId,
            leadId: lead.id,
            eventType: LeadEventType.AI_SUMMARY_CREATED,
            payload: {
              worker: "lead_scoring",
              provider: output.provider,
              score: output.score,
              signals: output.signals,
            },
          },
        });

        return tx.aIJob.update({
          where: { id: job.id },
          data: {
            status: AIJobStatus.SUCCESS,
            output,
            errorMessage: null,
            finishedAt: new Date(),
          },
          select: { id: true, status: true, attempts: true, output: true },
        });
      }

      if (job.jobType === AIJobType.LEAD_SUMMARY) {
        const output = summarizeLeadWithDummyProvider(leadInput);

        await tx.lead.update({
          where: { id: lead.id },
          data: { summary: output.summary },
          select: { id: true },
        });
        await tx.leadEvent.create({
          data: {
            tenantId: job.tenantId,
            leadId: lead.id,
            eventType: LeadEventType.AI_SUMMARY_CREATED,
            payload: {
              worker: "lead_summary",
              provider: output.provider,
            },
          },
        });

        return tx.aIJob.update({
          where: { id: job.id },
          data: {
            status: AIJobStatus.SUCCESS,
            output,
            errorMessage: null,
            finishedAt: new Date(),
          },
          select: { id: true, status: true, attempts: true, output: true },
        });
      }

      throw new WorkerProcessingError("AI_JOB_TYPE_UNSUPPORTED", "AI job type is not supported by this worker.", false);
    } catch (error) {
      return markAiJobFailure(tx, job.id, error, attempts);
    }
  });
}

export async function processQueuedLeadAiJobs(limit = 10, client: PrismaClientLike = prisma) {
  const jobs = await client.aIJob.findMany({
    where: {
      provider: WORKER_PROVIDER,
      status: AIJobStatus.QUEUED,
      jobType: { in: [AIJobType.LEAD_SCORING, AIJobType.LEAD_SUMMARY] },
    },
    orderBy: { queuedAt: "asc" },
    take: limit,
    select: { id: true },
  });
  const results = [];

  for (const job of jobs) {
    results.push(await processLeadAiJob(job.id, client));
  }

  return results;
}
