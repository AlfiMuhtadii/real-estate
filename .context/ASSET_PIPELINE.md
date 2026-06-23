# ASSET_PIPELINE.md

## Purpose

Visual assets are central to product quality. Asset chaos will destroy WebGL performance and luxury feel.

## Asset Types

```txt
image
video
document
floorplan
siteplan
texture
model optional
thumbnail
brochure
```

## Asset Variants

```txt
original
webp_1920
webp_1024
thumbnail
blur_placeholder
ktx2_texture optional later
```

## Required Metadata

```txt
width
height
file_size
mime_type
storage_key
project_id
tenant_id
usage_map
optimization_status
visibility
performance_cost
```

## Asset Governance

Track:

```txt
asset used in which scene
asset used in which gallery
missing asset
broken asset
too large asset
unoptimized asset
```

## MVP Rule

Do not allow huge uncompressed images to enter WebGL scene.

## TASK-CODEX-0108 CMS Mutation Foundation

```txt
Protected dashboard gallery/media mutation APIs manage metadata and gallery references.

Implemented:
- Gallery create/update/delete.
- Gallery item attach/update/detach/reorder.
- Media asset metadata update.

Lifecycle:
- MediaAsset rows are retained when a gallery or gallery item is deleted.
- Gallery deletion is blocked while SceneHotspot references the gallery.
- GalleryItem deletion detaches the media reference from that gallery only.

RBAC:
- Gallery mutation routes require gallery:write.
- Media metadata and upload routes require media:write.
```

## BACKLOG-ASSET-018 Upload Abstraction Foundation

```txt
Protected dashboard media upload is implemented at:
- POST /api/dashboard/media

Storage architecture:
- Storage adapter interface: src/lib/storage/types.ts.
- Default local adapter: src/lib/storage/local.ts.
- S3-compatible adapter seam: src/lib/storage/s3.ts.
- S3-compatible uploads are disabled for MVP and perform no real provider network calls.
- No S3, Cloudinary, or production provider credentials are committed.

Safe local config placeholders:
- STORAGE_DRIVER=local
- LOCAL_UPLOAD_ROOT=.local/uploads
- LOCAL_UPLOAD_PUBLIC_BASE_URL=/uploads/local
- S3_UPLOADS_ENABLED=false

Upload controls:
- Requires authenticated dashboard context.
- Requires media:write.
- Requires x-csrf-token.
- Requires multipart/form-data.
- Does not accept tenantId from the client.
- Optional projectId is validated inside authenticated tenant scope.
- Rejects files over 10 MiB.
- Allows image/jpeg, image/png, image/webp, image/avif, application/pdf, video/mp4, and video/webm.
- Creates a tenant-scoped MediaAsset row and AuditLog.
- Stores originalFileName, optimizationStatus=pending, and source=dashboard_upload in MediaAsset.metadata.

Still not implemented:
- S3-compatible provider implementation.
- Media binary deletion lifecycle beyond best-effort cleanup on upload DB failure.
```

## BACKLOG-ASSET-019 Asset Optimization Worker Foundation

```txt
Local/manual asset optimization worker foundation is implemented.

Implemented:
- Asset optimization job contract for queue asset.optimize.
- Manual local worker integration through runMvpWorkersOnce.
- Detection of local, tenant-scoped image MediaAsset records.
- Idempotent MediaAssetVariant creation for:
  - webp_1920
  - webp_1024
  - thumbnail
- Structured run summary with scanned, succeeded, skipped, failed, and per-media results.
- Failure recording through AuditLog with source=asset_optimization_worker.
- Success AuditLog rows for created MediaAssetVariant records.

Safety rules:
- Original MediaAsset provider, storageKey, url, mimeType, and binary are not mutated.
- Variant records are tenant-scoped and reference the original mediaAssetId.
- Unsupported assets are skipped safely.
- The worker only processes MIME types accepted by BACKLOG-ASSET-018 upload validation.
- Local filesystem paths are used internally only and are not exposed in result summaries.
- No cloud processing, S3 processing, external provider, or production orchestration is enabled.

MVP optimizer mode:
- mode=local_copy_placeholder.
- The worker copies validated source bytes into deterministic variant storage keys.
- This creates the pipeline foundation and idempotency contract but does not resize or transcode yet.
- Real WebP/thumbnail generation requires a future approved image optimizer dependency or service.

Still not implemented:
- Real image resizing/transcoding.
- Variant byte-size metadata.
- Blur placeholder generation.
- Durable Redis/BullMQ orchestration.
- Production dead-letter queues and observability dashboards.
```

## BACKLOG-ASSET-020 Secure Local Media Serving

```txt
Secure local media proxy foundation is implemented.

Implemented:
- Dashboard file route: GET /api/dashboard/media/:id/file
- Public file route: GET /api/public/projects/:slug/media/:mediaId
- Optional variant query for generated MediaAssetVariant rows: ?variant=thumbnail, ?variant=webp_1024, etc.
- Tenant-scoped MediaAsset lookup helpers for dashboard reads.
- Published-project-scoped MediaAsset lookup helpers for public reads.
- Shared byte response helper for local storage proxy reads.

Safety rules:
- Clients never provide tenantId, storageKey, LOCAL_UPLOAD_ROOT, or filesystem paths.
- Dashboard reads require authenticated dashboard context and project:read.
- Public reads require the project slug to resolve to a PUBLISHED project.
- Public media must belong to the published project or tenant-global media scope.
- Variant reads are resolved through their scoped parent MediaAsset.
- Successful file responses return raw bytes with Content-Type, Content-Length, Cache-Control, and X-Content-Type-Options.
- Error responses still use the standard API envelope.
- S3-compatible reads remain disabled in the MVP adapter seam.

Still not implemented:
- S3-compatible media serving.
- Signed expiring media URLs.
- HTTP range requests for large video assets.
```

## BACKLOG-ASSET-022 Per-Asset Visibility Policy

```txt
Per-asset public/private visibility policy is implemented through MediaAsset.metadata.visibility.

Implemented:
- Allowed visibility values: public, private.
- Dashboard uploads default to metadata.visibility=private.
- Dashboard media metadata PATCH validates metadata.visibility and normalizes missing visibility to private.
- Public media proxy reads require metadata.visibility=public.
- Public MediaAssetVariant proxy reads inherit the parent MediaAsset visibility policy.
- Public gallery detail filters out gallery items whose MediaAsset is not public.
- Seeded demo MediaAsset rows are marked visibility=public to preserve the local showroom demo after reseed.

Safety rules:
- Dashboard authenticated reads can still access private assets through GET /api/dashboard/media/:id/file.
- Public reads return MEDIA_NOT_FOUND for private or missing visibility metadata.
- Client tenantId, storageKey, LOCAL_UPLOAD_ROOT, and filesystem paths remain untrusted.
- Original MediaAsset storage provider, storageKey, url, and binary remain immutable.

Still not implemented:
- Visibility-specific dashboard UI controls.
- Signed expiring public URLs.
- Tenant/domain-specific public asset policies beyond project publication plus per-asset visibility.
- Bulk migration tool for existing uploaded assets without metadata.visibility.
```
