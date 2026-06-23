import { AIJobStatus, MessageChannel, MessageStatus } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import {
  combineWorkerRunCounters,
  createWorkerLogEntry,
  reportFailedWorkerJobs,
  summarizeAiJobResults,
  summarizeAssetOptimizationRun,
  summarizeOutboundMessageResults,
} from "@/server/observability/worker-observability";

describe("worker observability", () => {
  it("aggregates worker counters across AI, outbound, and asset results", () => {
    const aiCounters = summarizeAiJobResults([
      { status: AIJobStatus.SUCCESS, attempts: 1 },
      { status: AIJobStatus.QUEUED, attempts: 2 },
      { status: AIJobStatus.FAILED, attempts: 3 },
      { status: AIJobStatus.CANCELLED, attempts: 1 },
    ]);
    const outboundCounters = summarizeOutboundMessageResults([
      { status: MessageStatus.SENT, payload: { attempts: 1 } },
      { status: MessageStatus.QUEUED, payload: { attempts: 2 } },
      { status: MessageStatus.FAILED, payload: { attempts: 3 } },
    ]);
    const assetCounters = summarizeAssetOptimizationRun({
      scanned: 4,
      succeeded: 1,
      skipped: 2,
      failed: 1,
    });

    expect(aiCounters).toEqual({
      processed: 4,
      succeeded: 1,
      failed: 1,
      cancelled: 1,
      retried: 1,
      skipped: 0,
    });
    expect(combineWorkerRunCounters([aiCounters, outboundCounters, assetCounters])).toEqual({
      processed: 11,
      succeeded: 3,
      failed: 3,
      cancelled: 1,
      retried: 2,
      skipped: 2,
    });
  });

  it("creates structured worker log entries with private payload redaction", () => {
    const entry = createWorkerLogEntry({
      level: "warn",
      event: "worker.job.failed",
      requestId: "req_1",
      traceId: "trace_1",
      tenantId: "tenant_1",
      jobId: "job_1",
      provider: "dummy",
      status: "failed",
      errorCode: "WORKER_ERROR",
      errorMessage: "Processing failed.",
      timestamp: new Date("2026-06-22T00:00:00.000Z"),
      metadata: {
        payload: { prompt: "private prompt" },
        recipient: "+628123",
        nested: {
          email: "lead@example.test",
          safeCounter: 2,
        },
      },
    });

    expect(entry).toEqual(
      expect.objectContaining({
        timestamp: "2026-06-22T00:00:00.000Z",
        requestId: "req_1",
        traceId: "trace_1",
        tenantId: "tenant_1",
        jobId: "job_1",
        provider: "dummy",
        status: "failed",
        errorCode: "WORKER_ERROR",
      }),
    );
    expect(entry.metadata).toEqual({
      payload: "[REDACTED]",
      recipient: "[REDACTED]",
      nested: {
        email: "[REDACTED]",
        safeCounter: 2,
      },
    });
  });

  it("reports failed worker jobs without selecting private payload fields", async () => {
    const aiFindMany = vi.fn(async (args) => {
      expect(args.select).not.toHaveProperty("input");
      expect(args.select).not.toHaveProperty("output");
      expect(args.where).toEqual({ status: AIJobStatus.FAILED });

      return [
        {
          id: "ai_job_1",
          tenantId: "tenant_1",
          projectId: "project_1",
          leadId: "lead_1",
          jobType: "LEAD_SUMMARY",
          provider: "dummy",
          status: AIJobStatus.FAILED,
          attempts: 3,
          errorMessage: "Failed.",
          queuedAt: new Date("2026-06-22T00:00:00.000Z"),
          startedAt: null,
          finishedAt: new Date("2026-06-22T00:01:00.000Z"),
        },
      ];
    });
    const outboundFindMany = vi.fn(async (args) => {
      expect(args.select).not.toHaveProperty("payload");
      expect(args.select).not.toHaveProperty("recipient");
      expect(args.select).not.toHaveProperty("body");
      expect(args.where).toEqual({ status: { in: [MessageStatus.FAILED, MessageStatus.CANCELLED] } });

      return [
        {
          id: "outbound_1",
          tenantId: "tenant_1",
          projectId: "project_1",
          leadId: "lead_1",
          channel: MessageChannel.WHATSAPP,
          provider: "dummy",
          status: MessageStatus.FAILED,
          errorMessage: "Failed.",
          queuedAt: new Date("2026-06-22T00:00:00.000Z"),
          sentAt: null,
          failedAt: new Date("2026-06-22T00:01:00.000Z"),
        },
      ];
    });
    const client = {
      aIJob: { findMany: aiFindMany },
      outboundMessage: { findMany: outboundFindMany },
    };

    const report = await reportFailedWorkerJobs(client as never, 10);

    expect(report.counts).toEqual({
      failedAiJobs: 1,
      failedOrCancelledOutboundMessages: 1,
    });
    expect(report.aiJobs[0]).not.toHaveProperty("input");
    expect(report.aiJobs[0]).not.toHaveProperty("output");
    expect(report.outboundMessages[0]).not.toHaveProperty("payload");
    expect(report.outboundMessages[0]).not.toHaveProperty("recipient");
    expect(report.outboundMessages[0]).not.toHaveProperty("body");
  });
});
