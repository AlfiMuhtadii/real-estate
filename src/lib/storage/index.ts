import { getStorageConfig, type StorageConfig } from "@/lib/storage/config";
import { LocalStorageAdapter } from "@/lib/storage/local";
import { S3CompatibleStorageAdapter } from "@/lib/storage/s3";
import type { StorageAdapter } from "@/lib/storage/types";

export function createStorageAdapter(config: StorageConfig = getStorageConfig()): StorageAdapter {
  if (config.driver === "local") {
    return new LocalStorageAdapter(config.local);
  }

  return new S3CompatibleStorageAdapter(config.s3);
}

export * from "@/lib/storage/config";
export * from "@/lib/storage/local";
export * from "@/lib/storage/s3";
export * from "@/lib/storage/types";
