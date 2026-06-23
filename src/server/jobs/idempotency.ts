import { AIJobType } from "@prisma/client";
import { WORKER_QUEUES, type LeadAiJobType, type WorkerQueueName } from "@/server/jobs/types";

export function queueForAiJobType(jobType: LeadAiJobType): WorkerQueueName {
  switch (jobType) {
    case AIJobType.LEAD_SCORING:
      return WORKER_QUEUES.LEAD_SCORING;
    case AIJobType.LEAD_SUMMARY:
      return WORKER_QUEUES.LEAD_SUMMARY;
    default: {
      const exhaustive: never = jobType;
      throw new Error(`Unsupported AI job type: ${exhaustive}`);
    }
  }
}

export function leadAiDeduplicationKey(tenantId: string, leadId: string, jobType: LeadAiJobType) {
  return `${tenantId}:lead:${leadId}:ai:${jobType.toLowerCase()}`;
}

export function outboundMessageDeduplicationKey(tenantId: string, outboundMessageId: string) {
  return `${tenantId}:outbound-message:${outboundMessageId}`;
}

export function inputHasDeduplicationKey(input: unknown, deduplicationKey: string) {
  return (
    typeof input === "object" &&
    input !== null &&
    "deduplicationKey" in input &&
    (input as { deduplicationKey?: unknown }).deduplicationKey === deduplicationKey
  );
}
