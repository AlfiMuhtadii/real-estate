import type { AIJobStatus, AIJobType, MessageStatus } from "@prisma/client";

export const WORKER_QUEUES = {
  LEAD_SCORING: "lead.scoring",
  LEAD_SUMMARY: "lead.summary",
  MESSAGE_OUTBOUND: "message.outbound",
  ASSET_OPTIMIZE: "asset.optimize",
} as const;

export const WORKER_PROVIDER = "dummy";

export const WORKER_MAX_ATTEMPTS = 3;

export type WorkerQueueName = (typeof WORKER_QUEUES)[keyof typeof WORKER_QUEUES];

export type WorkerJobState = AIJobStatus | MessageStatus;

export type WorkerJobEnvelope<TPayload extends Record<string, unknown>> = {
  queue: WorkerQueueName;
  tenantId: string;
  projectId: string | null;
  leadId: string | null;
  deduplicationKey: string;
  requestId: string | null;
  payload: TPayload;
};

export type LeadAiJobType = Extract<AIJobType, "LEAD_SCORING" | "LEAD_SUMMARY">;

export type EnqueueLeadAiJobInput = {
  tenantId: string;
  projectId: string;
  leadId: string;
  jobType: LeadAiJobType;
  requestId?: string | null;
};

export type EnqueueLeadAiJobsResult = {
  scoringJobId: string;
  summaryJobId: string;
};

export class WorkerProcessingError extends Error {
  readonly code: string;
  readonly retryable: boolean;

  constructor(code: string, message: string, retryable = false) {
    super(message);
    this.name = "WorkerProcessingError";
    this.code = code;
    this.retryable = retryable;
  }
}
