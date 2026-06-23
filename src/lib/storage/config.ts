import type { StorageDriver } from "@/lib/storage/types";

export type LocalStorageConfig = {
  rootDir: string;
  publicBaseUrl: string;
};

export type S3CompatibleStorageConfig = {
  enabled: boolean;
  endpoint: string | null;
  bucket: string | null;
  region: string | null;
  publicBaseUrl: string | null;
};

export type StorageConfig = {
  driver: StorageDriver;
  local: LocalStorageConfig;
  s3: S3CompatibleStorageConfig;
};

function optionalEnv(value: string | undefined) {
  const normalized = value?.trim();

  return normalized ? normalized : null;
}

function readStorageDriver(value: string | undefined): StorageDriver {
  const normalized = optionalEnv(value)?.toLowerCase().replace("_", "-") ?? "local";

  if (normalized === "local") {
    return "local";
  }

  if (normalized === "s3" || normalized === "s3-compatible") {
    return "s3-compatible";
  }

  throw new Error("STORAGE_DRIVER must be local or s3-compatible.");
}

export function getStorageConfig(env: Record<string, string | undefined> = process.env): StorageConfig {
  return {
    driver: readStorageDriver(env.STORAGE_DRIVER),
    local: {
      rootDir: optionalEnv(env.LOCAL_UPLOAD_ROOT) ?? ".local/uploads",
      publicBaseUrl: optionalEnv(env.LOCAL_UPLOAD_PUBLIC_BASE_URL) ?? "/uploads/local",
    },
    s3: {
      enabled: optionalEnv(env.S3_UPLOADS_ENABLED) === "true",
      endpoint: optionalEnv(env.S3_ENDPOINT),
      bucket: optionalEnv(env.S3_BUCKET),
      region: optionalEnv(env.S3_REGION),
      publicBaseUrl: optionalEnv(env.S3_PUBLIC_BASE_URL),
    },
  };
}
