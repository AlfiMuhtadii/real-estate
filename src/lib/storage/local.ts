import { randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { MediaStorageProvider } from "@prisma/client";
import { ApiError } from "@/lib/api/response";
import type { LocalStorageConfig } from "@/lib/storage/config";
import type { PutObjectInput, StorageAdapter, StoredObject } from "@/lib/storage/types";

function sanitizeSegment(value: string) {
  const sanitized = value.trim().replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-");

  return sanitized || "unknown";
}

function sanitizeFileName(value: string) {
  const baseName = path.basename(value).replace(/[^a-zA-Z0-9._-]/g, "-").replace(/-+/g, "-");
  const normalized = baseName.replace(/^\.+/, "");

  return normalized || "upload";
}

export function resolveLocalStoragePath(rootDir: string, storageKey: string) {
  const root = path.resolve(rootDir);
  const target = path.resolve(root, ...storageKey.split("/"));
  const relative = path.relative(root, target);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new ApiError("VALIDATION_ERROR", "storageKey escapes the configured storage root.", 400);
  }

  return { root, target };
}

export function localStoragePublicUrl(baseUrl: string, storageKey: string) {
  const normalizedBase = baseUrl.replace(/\/+$/, "");
  const encodedKey = storageKey.split("/").map(encodeURIComponent).join("/");

  return `${normalizedBase}/${encodedKey}`;
}

export function createLocalStorageKey(input: Pick<PutObjectInput, "tenantId" | "projectId" | "fileName">) {
  const tenantSegment = sanitizeSegment(input.tenantId);
  const projectSegment = input.projectId ? sanitizeSegment(input.projectId) : "global";
  const fileName = sanitizeFileName(input.fileName);

  return `tenants/${tenantSegment}/projects/${projectSegment}/${randomUUID()}-${fileName}`;
}

export class LocalStorageAdapter implements StorageAdapter {
  constructor(private readonly config: LocalStorageConfig) {}

  async getObject(storageKey: string) {
    const { target } = resolveLocalStoragePath(this.config.rootDir, storageKey);

    return readFile(target);
  }

  async putObject(input: PutObjectInput): Promise<StoredObject> {
    const storageKey = input.storageKey ?? createLocalStorageKey(input);
    const { target } = resolveLocalStoragePath(this.config.rootDir, storageKey);

    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, input.data);

    return {
      provider: MediaStorageProvider.LOCAL,
      storageKey,
      url: localStoragePublicUrl(this.config.publicBaseUrl, storageKey),
      mimeType: input.mimeType,
      sizeBytes: input.data.byteLength,
    };
  }

  async deleteObject(storageKey: string) {
    const { target } = resolveLocalStoragePath(this.config.rootDir, storageKey);

    await rm(target, { force: true });
  }
}
