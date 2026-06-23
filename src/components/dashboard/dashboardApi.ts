import { requestJson } from "@/lib/api/client/http";
import type { ProjectDto } from "@/lib/db/projects";
import type { UnitDto } from "@/lib/db/units";

export type DashboardProject = ProjectDto;
export type DashboardUnit = UnitDto;

export type DashboardLead = {
  id: string;
  projectId: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  source: string;
  score: number | null;
  summary: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
};

export type DashboardSceneHotspot = {
  id: string;
  projectId: string;
  sceneConfigId?: string | null;
  roomId?: string | null;
  unitId?: string | null;
  galleryId?: string | null;
  label: string;
  kind: string;
  position: { x: number; y: number; z: number } | [number, number, number];
  payload: Record<string, any>;
  sortOrder: number;
  isActive?: boolean;
};

export type DashboardCameraPath = {
  id: string;
  key: string;
  name: string;
  path: any[];
};

export type DashboardScenePayload = {
  scene: {
    id: string;
    style: string;
    camera: Record<string, any>;
    performanceBudget: Record<string, any>;
  };
  objects: any[];
  hotspots: DashboardSceneHotspot[];
  cameraPaths: DashboardCameraPath[];
};

export type DashboardLoginResult = {
  user: {
    email: string;
    name: string;
  };
  tenant: {
    slug: string;
    name: string;
  };
  role: {
    slug: string;
    name: string;
  } | null;
  permissions: string[];
  session: {
    tokenType: "Bearer";
    accessToken: string;
    csrfToken: string;
    issuedAt: string;
    expiresAt: string;
    expiresInSeconds: number;
  };
};

export async function loginToDashboard(credentials: Record<string, any>): Promise<DashboardLoginResult> {
  return requestJson<DashboardLoginResult>("/api/dashboard/auth/session", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(credentials),
    cache: "no-store",
  });
}

export async function getDashboardProjects(): Promise<DashboardProject[]> {
  const result = await requestJson<{ projects: DashboardProject[] }>("/api/dashboard/projects", {
    cache: "no-store",
  });
  return result.projects;
}

export async function getDashboardProject(id: string): Promise<DashboardProject> {
  const result = await requestJson<{ project: DashboardProject }>(`/api/dashboard/projects/${id}`, {
    cache: "no-store",
  });
  return result.project;
}

export async function getDashboardUnits(projectId?: string | null): Promise<DashboardUnit[]> {
  const url = projectId ? `/api/dashboard/units?projectId=${projectId}` : "/api/dashboard/units";
  const result = await requestJson<{ units: DashboardUnit[] }>(url, {
    cache: "no-store",
  });
  return result.units;
}

export async function getDashboardLeads(): Promise<DashboardLead[]> {
  const result = await requestJson<{ leads: DashboardLead[] }>("/api/dashboard/leads", {
    cache: "no-store",
  });
  return result.leads;
}

export async function getDashboardScene(projectId: string): Promise<DashboardScenePayload> {
  return requestJson<DashboardScenePayload>(`/api/dashboard/scenes/${projectId}`, {
    cache: "no-store",
  });
}

export async function updateDashboardProject(id: string, data: Record<string, any>): Promise<DashboardProject> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  const result = await requestJson<{ project: DashboardProject }>(`/api/dashboard/projects/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  return result.project;
}

export async function updateDashboardUnit(id: string, data: Record<string, any>): Promise<DashboardUnit> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  const result = await requestJson<{ unit: DashboardUnit }>(`/api/dashboard/units/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  return result.unit;
}

export async function updateDashboardLeadStatus(id: string, status: string, reason?: string): Promise<DashboardLead> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  const result = await requestJson<{ lead: DashboardLead }>(`/api/dashboard/leads/${id}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify({ status, reason: reason || null }),
    cache: "no-store",
  });
  return result.lead;
}

export async function createDashboardHotspot(data: Record<string, any>): Promise<DashboardSceneHotspot> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  const result = await requestJson<{ hotspot: DashboardSceneHotspot }>("/api/dashboard/hotspots", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  return result.hotspot;
}

export async function updateDashboardHotspot(id: string, data: Record<string, any>): Promise<DashboardSceneHotspot> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  const result = await requestJson<{ hotspot: DashboardSceneHotspot }>(`/api/dashboard/hotspots/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  return result.hotspot;
}

export async function deleteDashboardHotspot(id: string): Promise<{ hotspot: DashboardSceneHotspot; deleted: boolean }> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  return requestJson<{ hotspot: DashboardSceneHotspot; deleted: boolean }>(`/api/dashboard/hotspots/${id}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    cache: "no-store",
  });
}

// Gallery API client wrappers
import type { DashboardGalleryDto, DashboardGalleryItemDto } from "@/lib/db/galleries";
import type { DashboardMediaAssetDto } from "@/lib/db/media";

export type { DashboardGalleryDto, DashboardGalleryItemDto, DashboardMediaAssetDto };

export async function getDashboardGalleries(projectId: string): Promise<DashboardGalleryDto[]> {
  const result = await requestJson<{ galleries: DashboardGalleryDto[] }>(`/api/dashboard/galleries?projectId=${projectId}`, {
    cache: "no-store",
  });
  return result.galleries;
}

export async function createDashboardGallery(data: {
  projectId: string;
  title: string;
  slug: string;
  description?: string | null;
}): Promise<DashboardGalleryDto> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  const result = await requestJson<{ gallery: DashboardGalleryDto }>("/api/dashboard/galleries", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  return result.gallery;
}

export async function updateDashboardGallery(
  id: string,
  data: { title?: string; slug?: string; description?: string | null }
): Promise<DashboardGalleryDto> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  const result = await requestJson<{ gallery: DashboardGalleryDto }>(`/api/dashboard/galleries/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  return result.gallery;
}

export async function deleteDashboardGallery(id: string): Promise<{ gallery: DashboardGalleryDto; deleted: boolean }> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  return requestJson<{ gallery: DashboardGalleryDto; deleted: boolean }>(`/api/dashboard/galleries/${id}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    cache: "no-store",
  });
}

// Media API client wrappers
export async function getDashboardMedia(projectId?: string | null): Promise<DashboardMediaAssetDto[]> {
  const url = projectId ? `/api/dashboard/media?projectId=${projectId}` : "/api/dashboard/media";
  const result = await requestJson<{ media: DashboardMediaAssetDto[] }>(url, {
    cache: "no-store",
  });
  return result.media;
}

export async function updateDashboardMedia(
  id: string,
  data: { projectId?: string | null; title?: string | null; altText?: string | null; metadata?: Record<string, any> | null }
): Promise<DashboardMediaAssetDto> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  const result = await requestJson<{ media: DashboardMediaAssetDto }>(`/api/dashboard/media/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  return result.media;
}

// Gallery Item API client wrappers
export async function attachGalleryItem(
  galleryId: string,
  data: { mediaAssetId: string; title?: string | null; caption?: string | null; sortOrder?: number }
): Promise<DashboardGalleryItemDto> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  const result = await requestJson<{ item: DashboardGalleryItemDto }>(`/api/dashboard/galleries/${galleryId}/items`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  return result.item;
}

export async function updateGalleryItem(
  galleryId: string,
  itemId: string,
  data: { title?: string | null; caption?: string | null; sortOrder?: number }
): Promise<DashboardGalleryItemDto> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  const result = await requestJson<{ item: DashboardGalleryItemDto }>(`/api/dashboard/galleries/${galleryId}/items/${itemId}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  return result.item;
}

export async function deleteGalleryItem(
  galleryId: string,
  itemId: string
): Promise<{ item: DashboardGalleryItemDto; deleted: boolean }> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  return requestJson<{ item: DashboardGalleryItemDto; deleted: boolean }>(`/api/dashboard/galleries/${galleryId}/items/${itemId}`, {
    method: "DELETE",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    cache: "no-store",
  });
}

export async function reorderGalleryItems(galleryId: string, itemIds: string[]): Promise<DashboardGalleryDto> {
  const csrfToken = typeof window !== "undefined" ? localStorage.getItem("gpa_csrf_token") || "" : "";
  const result = await requestJson<{ gallery: DashboardGalleryDto }>(`/api/dashboard/galleries/${galleryId}/reorder`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "x-csrf-token": csrfToken,
    },
    body: JSON.stringify({ itemIds }),
    cache: "no-store",
  });
  return result.gallery;
}
