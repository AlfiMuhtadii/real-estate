import { processQueuedAssetOptimizations } from "@/server/assets/asset-optimizer";
import {
  combineWorkerRunCounters,
  createWorkerLogEntry,
  summarizeAiJobResults,
  summarizeAssetOptimizationRun,
  summarizeOutboundMessageResults,
} from "@/server/observability/worker-observability";
import { processQueuedLeadAiJobs } from "@/server/workers/lead-ai-worker";
import { processQueuedOutboundMessages } from "@/server/workers/outbound-message-worker";

export type WorkerRunOnceOptions = {
  assetLimit?: number;
  aiLimit?: number;
  outboundLimit?: number;
  requestId?: string | null;
  traceId?: string | null;
};

export async function runMvpWorkersOnce(options: WorkerRunOnceOptions = {}) {
  const assets = await processQueuedAssetOptimizations({ limit: options.assetLimit ?? 10 });
  const ai = await processQueuedLeadAiJobs(options.aiLimit ?? 10);
  const outbound = await processQueuedOutboundMessages(options.outboundLimit ?? 10);
  const assetCounters = summarizeAssetOptimizationRun(assets);
  const aiCounters = summarizeAiJobResults(ai);
  const outboundCounters = summarizeOutboundMessageResults(outbound);
  const counters = combineWorkerRunCounters([assetCounters, aiCounters, outboundCounters]);
  const status = counters.failed > 0 || counters.cancelled > 0 ? "completed_with_attention" : "completed";

  return {
    assetScanned: assets.scanned,
    assetSucceeded: assets.succeeded,
    assetSkipped: assets.skipped,
    assetFailed: assets.failed,
    aiProcessed: ai.length,
    outboundProcessed: outbound.length,
    counters,
    queues: {
      assetOptimize: assetCounters,
      leadAi: aiCounters,
      outboundMessages: outboundCounters,
    },
    logs: [
      createWorkerLogEntry({
        level: status === "completed" ? "info" : "warn",
        event: "worker.run_once.completed",
        requestId: options.requestId ?? null,
        traceId: options.traceId ?? null,
        status,
        metadata: {
          assetScanned: assets.scanned,
          aiProcessed: ai.length,
          outboundProcessed: outbound.length,
          counters,
        },
      }),
    ],
  };
}
