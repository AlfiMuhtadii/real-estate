import type { MediaStorageProvider } from "@prisma/client";

export type StorageDriver = "local" | "s3-compatible";

export type StoredObject = {
  provider: MediaStorageProvider;
  storageKey: string;
  url: string;
  mimeType: string;
  sizeBytes: number;
  etag?: string;
};

export type PutObjectInput = {
  tenantId: string;
  projectId: string | null;
  fileName: string;
  mimeType: string;
  data: Uint8Array;
  storageKey?: string;
};

export interface StorageAdapter {
  getObject(storageKey: string): Promise<Uint8Array>;
  putObject(input: PutObjectInput): Promise<StoredObject>;
  deleteObject(storageKey: string): Promise<void>;
}
