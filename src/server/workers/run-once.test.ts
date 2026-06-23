import { AIJobStatus, MessageStatus } from "@prisma/client";
import { processQueuedAssetOptimizations } from "@/server/assets/asset-optimizer";
import { processQueuedLeadAiJobs } from "@/server/workers/lead-ai-worker";
import { processQueuedOutboundMessages } from "@/server/workers/outbound-message-worker";
import { runMvpWorkersOnce } from "@/server/workers/run-once";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/assets/asset-optimizer", () => ({
  processQueuedAssetOptimizations: vi.fn(),
}));

vi.mock("@/server/workers/lead-ai-worker", () => ({
  processQueuedLeadAiJobs: vi.fn(),
}));

vi.mock("@/server/workers/outbound-message-worker", () => ({
  processQueuedOutboundMessages: vi.fn(),
}));

const mockedProcessAssets = vi.mocked(processQueuedAssetOptimizations);
const mockedProcessLeadAiJobs = vi.mocked(processQueuedLeadAiJobs);
const mockedProcessOutboundMessages = vi.mocked(processQueuedOutboundMessages);

describe("runMvpWorkersOnce", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns per-queue and total worker observability counters", async () => {
    mockedProcessAssets.mockResolvedValue({
      scanned: 3,
      succeeded: 1,
      skipped: 1,
      failed: 1,
      results: [],
    });
    mockedProcessLeadAiJobs.mockResolvedValue([
      { id: "ai_1", status: AIJobStatus.SUCCESS, attempts: 1, output: null },
      { id: "ai_2", status: AIJobStatus.QUEUED, attempts: 2, errorMessage: "Retry later." },
    ]);
    mockedProcessOutboundMessages.mockResolvedValue([
      { id: "msg_1", status: MessageStatus.SENT, providerMessageId: "dry_run_msg_1", payload: { attempts: 1 } },
      { id: "msg_2", status: MessageStatus.FAILED, errorMessage: "Failed." },
    ]);

    const summary = await runMvpWorkersOnce({
      assetLimit: 3,
      aiLimit: 2,
      outboundLimit: 2,
      requestId: "req_1",
      traceId: "trace_1",
    });

    expect(mockedProcessAssets).toHaveBeenCalledWith({ limit: 3 });
    expect(mockedProcessLeadAiJobs).toHaveBeenCalledWith(2);
    expect(mockedProcessOutboundMessages).toHaveBeenCalledWith(2);
    expect(summary.counters).toEqual({
      processed: 7,
      succeeded: 3,
      failed: 2,
      cancelled: 0,
      retried: 1,
      skipped: 1,
    });
    expect(summary.queues.assetOptimize).toEqual({
      processed: 3,
      succeeded: 1,
      failed: 1,
      cancelled: 0,
      retried: 0,
      skipped: 1,
    });
    expect(summary.logs[0]).toEqual(
      expect.objectContaining({
        event: "worker.run_once.completed",
        requestId: "req_1",
        traceId: "trace_1",
        status: "completed_with_attention",
      }),
    );
  });
});
