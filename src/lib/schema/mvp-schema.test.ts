import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const schemaPath = join(process.cwd(), "prisma", "schema.prisma");
const migrationPath = join(
  process.cwd(),
  "prisma",
  "migrations",
  "20260620134500_enterprise_schema_mvp",
  "migration.sql",
);
const seedPath = join(process.cwd(), "prisma", "seed.js");

const schema = readFileSync(schemaPath, "utf8");

const requiredTables = [
  "tenants",
  "users",
  "tenant_users",
  "roles",
  "permissions",
  "role_permissions",
  "projects",
  "properties",
  "units",
  "unit_status_history",
  "unit_price_history",
  "rooms",
  "media_assets",
  "media_asset_variants",
  "galleries",
  "gallery_items",
  "scene_configs",
  "scene_config_versions",
  "scene_hotspots",
  "camera_paths",
  "visitor_sessions",
  "interaction_events",
  "leads",
  "lead_events",
  "lead_interests",
  "lead_status_history",
  "ai_jobs",
  "message_templates",
  "outbound_messages",
  "audit_logs",
  "consent_records",
] as const;

const tenantScopedModels = [
  "TenantUser",
  "Role",
  "RolePermission",
  "Project",
  "Property",
  "Unit",
  "UnitStatusHistory",
  "UnitPriceHistory",
  "Room",
  "MediaAsset",
  "MediaAssetVariant",
  "Gallery",
  "GalleryItem",
  "SceneConfig",
  "SceneConfigVersion",
  "SceneHotspot",
  "CameraPath",
  "VisitorSession",
  "InteractionEvent",
  "Lead",
  "LeadEvent",
  "LeadInterest",
  "LeadStatusHistory",
  "AIJob",
  "MessageTemplate",
  "OutboundMessage",
  "AuditLog",
  "ConsentRecord",
] as const;

function modelBlock(modelName: string) {
  const match = schema.match(new RegExp(`model\\s+${modelName}\\s+\\{([\\s\\S]*?)\\n\\}`));

  if (!match?.[1]) {
    throw new Error(`Missing Prisma model: ${modelName}`);
  }

  return match[1];
}

describe("MVP enterprise schema contract", () => {
  it("maps every required MVP table to snake_case PostgreSQL names", () => {
    for (const table of requiredTables) {
      expect(schema).toContain(`@@map("${table}")`);
    }
  });

  it("keeps business models tenant scoped", () => {
    for (const model of tenantScopedModels) {
      expect(modelBlock(model)).toContain('@map("tenant_id")');
    }
  });

  it("includes generated migration SQL and deterministic seed data", () => {
    expect(existsSync(migrationPath)).toBe(true);
    expect(existsSync(seedPath)).toBe(true);

    const migration = readFileSync(migrationPath, "utf8");
    const seed = readFileSync(seedPath, "utf8");

    expect(migration).toContain('CREATE TABLE "tenants"');
    expect(migration).toContain('CREATE TABLE "outbound_messages"');
    expect(seed).toContain("gpa-the-luxury-demo");
    expect(seed).toContain('provider: "dummy"');
  });
});
