// Wire DTOs for the public API. These mirror the server response shapes
// (see .context/API_CONTRACT.md) but live in the client layer so the runtime
// scene model can evolve independently of the transport payload.

export type SceneDto = {
  id: string;
  projectId: string;
  name: string;
  style: string;
  status: string;
  currentVersion: number;
  updatedAt: string;
  // Optional JSON-driven config overlaid from SceneConfig.config.scene.
  camera?: unknown;
  lighting?: unknown;
  postprocessing?: unknown;
  performanceBudget?: unknown;
  accent?: unknown;
  [key: string]: unknown;
};

export type HotspotDto = {
  id: string;
  roomId: string | null;
  unitId: string | null;
  galleryId: string | null;
  label: string;
  kind: string;
  position: unknown;
  payload: unknown;
  sortOrder: number;
};

export type CameraPathDto = {
  id: string;
  key: string;
  name: string;
  path: unknown;
  durationMs: number;
  isDefault: boolean;
};

export type ScenePayloadDto = {
  scene: SceneDto;
  objects: unknown[];
  hotspots: HotspotDto[];
  cameraPaths: CameraPathDto[];
};

// Supported interaction event types accepted by POST /events.
export type InteractionEventType =
  | "scene_loaded"
  | "hotspot_clicked"
  | "gallery_opened"
  | "unit_viewed"
  | "lead_submitted"
  | "concierge_requested";

export type InteractionEventInput = {
  eventType: InteractionEventType;
  anonymousId: string;
  payload?: Record<string, unknown>;
  hotspotId?: string | null;
  roomId?: string | null;
  unitId?: string | null;
};

export type InteractionEventResult = {
  id: string;
  eventType: string;
  createdAt: string;
  visitorSessionId: string;
};

export type LeadConsents = {
  marketingWhatsapp?: boolean;
  aiProcessing?: boolean;
  personalization?: boolean;
};

export type LeadContext = {
  visitorSessionId?: string | null;
  interestedUnitIds?: string[];
  lastHotspotId?: string | null;
};

export type LeadCreateInput = {
  name: string;
  email?: string | null;
  phone?: string | null;
  message?: string | null;
  consents?: LeadConsents;
  context?: LeadContext;
};

export type LeadResult = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  createdAt: string;
};

// ---------------------------------------------------------------------------
// Public unit + gallery overlay DTOs (TASK-CLAUDE-0204)
// Mirror the server response shapes from src/lib/db/units.ts and galleries.ts.
// ---------------------------------------------------------------------------

export type PublicUnitSummaryDto = {
  id: string;
  projectId: string;
  code: string;
  name: string;
  description: string | null;
  status: string;
  bedrooms: number | null;
  bathrooms: string | null;
  floor: number | null;
  building: string | null;
  areaSqm: string | null;
  priceAmount: string | null;
  currency: string | null;
};

export type PublicRoomDto = {
  id: string;
  unitId: string;
  slug: string;
  name: string;
  roomType: string;
  description: string | null;
  floor: number | null;
  areaSqm: string | null;
  displayOrder: number;
};

export type PublicGalleryRefDto = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
};

export type PublicUnitDetailDto = PublicUnitSummaryDto & {
  property: { id: string; name: string; slug: string } | null;
  rooms: PublicRoomDto[];
  galleries: PublicGalleryRefDto[];
  hotspots: Array<{
    id: string;
    roomId: string | null;
    galleryId: string | null;
    label: string;
    kind: string;
    position: unknown;
    payload: unknown;
    sortOrder: number;
  }>;
};

export type MediaVariantDto = {
  id: string;
  name: string;
  width: number | null;
  height: number | null;
  url: string;
  mimeType: string | null;
};

export type GalleryMediaDto = {
  id: string;
  type: string;
  url: string;
  mimeType: string | null;
  title: string | null;
  altText: string | null;
  variants: MediaVariantDto[];
};

export type GalleryItemDto = {
  id: string;
  title: string | null;
  caption: string | null;
  sortOrder: number;
  media: GalleryMediaDto;
};

export type PublicGalleryDetailDto = {
  id: string;
  projectId: string;
  slug: string;
  title: string;
  description: string | null;
  items: GalleryItemDto[];
};
