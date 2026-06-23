export const DASHBOARD_PERMISSIONS = {
  PROJECT_READ: "project:read",
  PROJECT_WRITE: "project:write",
  GALLERY_WRITE: "gallery:write",
  MEDIA_WRITE: "media:write",
  UNIT_READ: "unit:read",
  UNIT_WRITE: "unit:write",
  LEAD_READ: "lead:read",
  LEAD_WRITE: "lead:write",
  SCENE_READ: "scene:read",
  SCENE_WRITE: "scene:write",
} as const;

export type PermissionKey = (typeof DASHBOARD_PERMISSIONS)[keyof typeof DASHBOARD_PERMISSIONS];

export function hasPermission(permissionKeys: readonly string[], requiredPermission: PermissionKey) {
  return permissionKeys.includes(requiredPermission);
}
