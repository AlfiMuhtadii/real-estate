import type { WorkerJobEnvelope } from "@/server/jobs/types";
import { WORKER_QUEUES } from "@/server/jobs/types";

export const ASSET_OPTIMIZATION_VARIANTS = [
  { name: "webp_1920", width: 1920, height: null },
  { name: "webp_1024", width: 1024, height: null },
  { name: "thumbnail", width: 320, height: null },
] as const;

export type AssetOptimizationVariantName = (typeof ASSET_OPTIMIZATION_VARIANTS)[number]["name"];

export type AssetOptimizationJobPayload = {
  mediaAssetId: string;
  variants: AssetOptimizationVariantName[];
  mode: "local_copy_placeholder";
};

export function assetOptimizationDeduplicationKey(tenantId: string, mediaAssetId: string) {
  return `${tenantId}:media:${mediaAssetId}:asset:optimize`;
}

export function assetOptimizationJobEnvelope(input: {
  tenantId: string;
  projectId: string | null;
  mediaAssetId: string;
  requestId?: string | null;
}): WorkerJobEnvelope<AssetOptimizationJobPayload> {
  return {
    queue: WORKER_QUEUES.ASSET_OPTIMIZE,
    tenantId: input.tenantId,
    projectId: input.projectId,
    leadId: null,
    deduplicationKey: assetOptimizationDeduplicationKey(input.tenantId, input.mediaAssetId),
    requestId: input.requestId ?? null,
    payload: {
      mediaAssetId: input.mediaAssetId,
      variants: ASSET_OPTIMIZATION_VARIANTS.map((variant) => variant.name),
      mode: "local_copy_placeholder",
    },
  };
}
