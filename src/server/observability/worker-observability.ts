import { AIJobStatus, MessageStatus } from "@prisma/client";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

export type WorkerRunCounters = {
  processed: number;
  succeeded: number;
  failed: number;
  cancelled: number;
  retried: number;
  skipped: number;
};

export type WorkerLogLevel = "debug" | "info" | "warn" | "error";

export type WorkerStructuredLogInput = {
  level: WorkerLogLevel;
  event: string;
  requestId?: string | null;
  traceId?: string | null;
  tenantId?: string | null;
  userId?: string | null;
  queue?: string | null;
  jobId?: string | null;
  messageId?: string | null;
  mediaAssetId?: string | null;
  provider?: string | null;
  status?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  metadata?: Record<string, unknown>;
  timestamp?: Date;
};

export type WorkerStructuredLogEntry = Omit<WorkerStructuredLogInput, "timestamp" | "metadata"> & {
  timestamp: string;
  metadata?: Record<string, unknown>;
};

type AiJobObservation = {
  status: AIJobStatus | string;
  attempts?: number | null;
};

type OutboundMessageObservation = {
  status: MessageStatus | string;
  payload?: unknown;
};

type AssetRunObservation = {
  scanned: number;
  succeeded: number;
  skipped: number;
  failed: number;
};

const redactedKeys = new Set([
  "body",
  "email",
  "input",
  "message",
  "output",
  "password",
  "payload",
  "phone",
  "recipient",
  "secret",
  "token",
]);

export function createWorkerRunCounters(input: Partial<WorkerRunCounters> = {}): WorkerRunCounters {
  return {
    processed: input.processed ?? 0,
    succeeded: input.succeeded ?? 0,
    failed: input.failed ?? 0,
    cancelled: input.cancelled ?? 0,
    retried: input.retried ?? 0,
    skipped: input.skipped ?? 0,
  };
}

export function combineWorkerRunCounters(counters: readonly WorkerRunCounters[]): WorkerRunCounters {
  return counters.reduce(
    (total, item) => ({
      processed: total.processed + item.processed,
      succeeded: total.succeeded + item.succeeded,
      failed: total.failed + item.failed,
      cancelled: total.cancelled + item.cancelled,
      retried: total.retried + item.retried,
      skipped: total.skipped + item.skipped,
    }),
    createWorkerRunCounters(),
  );
}

function incrementStatusCounter(counters: WorkerRunCounters, status: string, retried: boolean) {
  if (status === AIJobStatus.SUCCESS || status === MessageStatus.SENT || status === MessageStatus.DELIVERED) {
    counters.succeeded += 1;
    return;
  }

  if (status === AIJobStatus.FAILED || status === MessageStatus.FAILED) {
    counters.failed += 1;
    return;
  }

  if (status === AIJobStatus.CANCELLED || status === MessageStatus.CANCELLED) {
    counters.cancelled += 1;
    return;
  }

  if (retried) {
    counters.retried += 1;
    return;
  }

  counters.skipped += 1;
}

function outboundAttemptsFromPayload(payload: unknown) {
  if (typeof payload !== "object" || payload === null || !("attempts" in payload)) {
    return 0;
  }

  const attempts = (payload as { attempts?: unknown }).attempts;

  return typeof attempts === "number" && Number.isFinite(attempts) ? attempts : 0;
}

export function summarizeAiJobResults(results: readonly AiJobObservation[]): WorkerRunCounters {
  const counters = createWorkerRunCounters({ processed: results.length });

  for (const result of results) {
    incrementStatusCounter(counters, String(result.status), (result.attempts ?? 0) > 0 && result.status === AIJobStatus.QUEUED);
  }

  return counters;
}

export function summarizeOutboundMessageResults(results: readonly OutboundMessageObservation[]): WorkerRunCounters {
  const counters = createWorkerRunCounters({ processed: results.length });

  for (const result of results) {
    incrementStatusCounter(
      counters,
      String(result.status),
      outboundAttemptsFromPayload(result.payload) > 0 && result.status === MessageStatus.QUEUED,
    );
  }

  return counters;
}

export function summarizeAssetOptimizationRun(summary: AssetRunObservation): WorkerRunCounters {
  return createWorkerRunCounters({
    processed: summary.scanned,
    succeeded: summary.succeeded,
    failed: summary.failed,
    skipped: summary.skipped,
  });
}

function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 5) {
    return "[MAX_DEPTH]";
  }

  if (Array.isArray(value)) {
    return value.map((item) => redactValue(item, depth + 1));
  }

  if (typeof value !== "object" || value === null) {
    return value;
  }

  const redacted: Record<string, unknown> = {};

  for (const [key, item] of Object.entries(value)) {
    redacted[key] = redactedKeys.has(key.toLowerCase()) ? "[REDACTED]" : redactValue(item, depth + 1);
  }

  return redacted;
}

export function redactWorkerLogMetadata(metadata: Record<string, unknown>): Record<string, unknown> {
  return redactValue(metadata) as Record<string, unknown>;
}

export function createWorkerLogEntry(input: WorkerStructuredLogInput): WorkerStructuredLogEntry {
  return {
    timestamp: (input.timestamp ?? new Date()).toISOString(),
    level: input.level,
    event: input.event,
    requestId: input.requestId ?? null,
    traceId: input.traceId ?? null,
    tenantId: input.tenantId ?? null,
    userId: input.userId ?? null,
    queue: input.queue ?? null,
    jobId: input.jobId ?? null,
    messageId: input.messageId ?? null,
    mediaAssetId: input.mediaAssetId ?? null,
    provider: input.provider ?? null,
    status: input.status ?? null,
    errorCode: input.errorCode ?? null,
    errorMessage: input.errorMessage ?? null,
    ...(input.metadata ? { metadata: redactWorkerLogMetadata(input.metadata) } : {}),
  };
}

export async function reportFailedWorkerJobs(client: PrismaClientLike = prisma, limit = 25) {
  const [aiJobs, outboundMessages] = await Promise.all([
    client.aIJob.findMany({
      where: { status: AIJobStatus.FAILED },
      orderBy: [{ finishedAt: "desc" }, { queuedAt: "desc" }],
      take: limit,
      select: {
        id: true,
        tenantId: true,
        projectId: true,
        leadId: true,
        jobType: true,
        provider: true,
        status: true,
        attempts: true,
        errorMessage: true,
        queuedAt: true,
        startedAt: true,
        finishedAt: true,
      },
    }),
    client.outboundMessage.findMany({
      where: { status: { in: [MessageStatus.FAILED, MessageStatus.CANCELLED] } },
      orderBy: [{ failedAt: "desc" }, { queuedAt: "desc" }],
      take: limit,
      select: {
        id: true,
        tenantId: true,
        projectId: true,
        leadId: true,
        channel: true,
        provider: true,
        status: true,
        errorMessage: true,
        queuedAt: true,
        sentAt: true,
        failedAt: true,
      },
    }),
  ]);

  return {
    generatedAt: new Date().toISOString(),
    counts: {
      failedAiJobs: aiJobs.length,
      failedOrCancelledOutboundMessages: outboundMessages.length,
    },
    aiJobs,
    outboundMessages,
  };
}
