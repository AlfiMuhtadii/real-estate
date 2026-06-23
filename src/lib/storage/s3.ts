import { ApiError } from "@/lib/api/response";
import type { S3CompatibleStorageConfig } from "@/lib/storage/config";
import type { PutObjectInput, StorageAdapter, StoredObject } from "@/lib/storage/types";

export class S3CompatibleStorageAdapter implements StorageAdapter {
  constructor(private readonly config: S3CompatibleStorageConfig) {}

  async getObject(storageKey: string): Promise<Uint8Array> {
    void storageKey;

    throw new ApiError("INTERNAL_ERROR", "S3-compatible reads are disabled for the MVP storage seam.", 500, {
      enabled: this.config.enabled,
      endpointConfigured: Boolean(this.config.endpoint),
      bucketConfigured: Boolean(this.config.bucket),
    });
  }

  async putObject(input: PutObjectInput): Promise<StoredObject> {
    void input;

    throw new ApiError("INTERNAL_ERROR", "S3-compatible uploads are disabled for the MVP storage seam.", 500, {
      enabled: this.config.enabled,
      endpointConfigured: Boolean(this.config.endpoint),
      bucketConfigured: Boolean(this.config.bucket),
      regionConfigured: Boolean(this.config.region),
      publicBaseUrlConfigured: Boolean(this.config.publicBaseUrl),
    });
  }

  async deleteObject(storageKey: string) {
    void storageKey;
  }
}
