import { AuditAction, LeadEventType, LeadStatus, Prisma, ProjectStatus, UnitStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { createDashboardProject, parseDashboardProjectCreateInput } from "@/lib/db/projects";
import { parseDashboardUnitUpdateInput, updateDashboardUnit } from "@/lib/db/units";
import { parseDashboardLeadStatusUpdateInput, updateDashboardLeadStatus } from "@/lib/db/leads";
import type { PrismaClientLike } from "@/lib/db/prisma";

const projectId = "10000000-0000-4000-8000-000000000101";
const unitId = "10000000-0000-4000-8000-000000000701";
const leadId = "10000000-0000-4000-8000-000000000901";
const now = new Date("2026-06-21T00:00:00.000Z");

describe("dashboard mutation services", () => {
  it("creates a tenant-scoped project and audit log in one transaction", async () => {
    const operations: string[] = [];
    const tx = {
      project: {
        create: async (args: unknown) => {
          operations.push("project.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId: "tenant_1",
                createdByUserId: "user_1",
                slug: "sky-villa",
                status: ProjectStatus.PUBLISHED,
              }),
            }),
          );

          return {
            id: projectId,
            name: "Sky Villa",
            slug: "sky-villa",
            status: ProjectStatus.PUBLISHED,
            shortDescription: null,
            longDescription: null,
            locationName: null,
            city: "Jakarta",
            country: "Indonesia",
            currency: "USD",
            brandName: null,
            publishedAt: now,
            createdAt: now,
            updatedAt: now,
          };
        },
      },
      auditLog: {
        create: async (args: unknown) => {
          operations.push("auditLog.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId: "tenant_1",
                projectId,
                actorUserId: "user_1",
                action: AuditAction.PUBLISH,
                entityType: "Project",
                entityId: projectId,
                metadata: expect.objectContaining({ requestId: "req_1" }),
              }),
            }),
          );
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const project = await createDashboardProject(
      "tenant_1",
      "user_1",
      parseDashboardProjectCreateInput({
        name: "Sky Villa",
        slug: "sky-villa",
        status: "published",
        city: "Jakarta",
        currency: "usd",
      }),
      "req_1",
      client,
    );

    expect(project.id).toBe(projectId);
    expect(operations).toEqual(["project.create", "auditLog.create"]);
  });

  it("updates a tenant-scoped unit with status and price history plus audit log", async () => {
    const operations: string[] = [];
    const before = {
      id: unitId,
      projectId,
      propertyId: "10000000-0000-4000-8000-000000000501",
      code: "A-2801",
      name: "Sky Suite",
      description: null,
      status: UnitStatus.AVAILABLE,
      bedrooms: 3,
      bathrooms: new Prisma.Decimal("3.5"),
      floor: 28,
      building: "Tower A",
      areaSqm: new Prisma.Decimal("238.5"),
      priceAmount: new Prisma.Decimal("100000"),
      currency: "IDR",
      createdAt: now,
      updatedAt: now,
    };
    const after = {
      ...before,
      status: UnitStatus.RESERVED,
      priceAmount: new Prisma.Decimal("125000"),
      updatedAt: new Date("2026-06-21T00:05:00.000Z"),
    };
    const tx = {
      unit: {
        findFirst: async (args: unknown) => {
          operations.push("unit.findFirst");
          expect(args).toEqual(expect.objectContaining({ where: { id: unitId, tenantId: "tenant_1" } }));
          return before;
        },
        update: async (args: unknown) => {
          operations.push("unit.update");
          expect(args).toEqual(
            expect.objectContaining({
              where: { id: unitId },
              data: expect.objectContaining({
                status: UnitStatus.RESERVED,
                priceAmount: "125000",
              }),
            }),
          );
          return after;
        },
      },
      unitStatusHistory: {
        create: async (args: unknown) => {
          operations.push("unitStatusHistory.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId: "tenant_1",
                unitId,
                fromStatus: UnitStatus.AVAILABLE,
                toStatus: UnitStatus.RESERVED,
                changedByUserId: "user_1",
              }),
            }),
          );
        },
      },
      unitPriceHistory: {
        create: async (args: unknown) => {
          operations.push("unitPriceHistory.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId: "tenant_1",
                unitId,
                amount: "125000",
                changedByUserId: "user_1",
              }),
            }),
          );
        },
      },
      auditLog: {
        create: async (args: unknown) => {
          operations.push("auditLog.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId: "tenant_1",
                projectId,
                actorUserId: "user_1",
                action: AuditAction.STATUS_CHANGE,
                entityType: "Unit",
                entityId: unitId,
              }),
            }),
          );
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const unit = await updateDashboardUnit(
      "tenant_1",
      "user_1",
      unitId,
      parseDashboardUnitUpdateInput({
        status: "reserved",
        priceAmount: "125000",
        statusReason: "Buyer hold",
        priceReason: "Updated launch price",
      }),
      "req_1",
      client,
    );

    expect(unit.status).toBe(UnitStatus.RESERVED);
    expect(operations).toEqual([
      "unit.findFirst",
      "unit.update",
      "unitStatusHistory.create",
      "unitPriceHistory.create",
      "auditLog.create",
    ]);
  });

  it("updates lead status with status history, event, and audit log", async () => {
    const operations: string[] = [];
    const before = {
      id: leadId,
      projectId,
      name: "Lead",
      email: "lead@example.test",
      phone: null,
      status: LeadStatus.NEW,
      source: "showroom",
      score: null,
      summary: null,
      createdAt: now,
      updatedAt: now,
    };
    const after = {
      ...before,
      status: LeadStatus.QUALIFIED,
      updatedAt: new Date("2026-06-21T00:10:00.000Z"),
    };
    const tx = {
      lead: {
        findFirst: async (args: unknown) => {
          operations.push("lead.findFirst");
          expect(args).toEqual(expect.objectContaining({ where: { id: leadId, tenantId: "tenant_1" } }));
          return before;
        },
        update: async (args: unknown) => {
          operations.push("lead.update");
          expect(args).toEqual(
            expect.objectContaining({
              where: { id: leadId },
              data: { status: LeadStatus.QUALIFIED },
            }),
          );
          return after;
        },
      },
      leadStatusHistory: {
        create: async (args: unknown) => {
          operations.push("leadStatusHistory.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId: "tenant_1",
                leadId,
                fromStatus: LeadStatus.NEW,
                toStatus: LeadStatus.QUALIFIED,
                changedByUserId: "user_1",
              }),
            }),
          );
        },
      },
      leadEvent: {
        create: async (args: unknown) => {
          operations.push("leadEvent.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId: "tenant_1",
                leadId,
                eventType: LeadEventType.STATUS_CHANGED,
                createdByUserId: "user_1",
              }),
            }),
          );
        },
      },
      auditLog: {
        create: async (args: unknown) => {
          operations.push("auditLog.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId: "tenant_1",
                projectId,
                actorUserId: "user_1",
                action: AuditAction.STATUS_CHANGE,
                entityType: "Lead",
                entityId: leadId,
              }),
            }),
          );
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const lead = await updateDashboardLeadStatus(
      "tenant_1",
      "user_1",
      leadId,
      parseDashboardLeadStatusUpdateInput({ status: "qualified", reason: "Meets budget" }),
      "req_1",
      client,
    );

    expect(lead.status).toBe(LeadStatus.QUALIFIED);
    expect(operations).toEqual([
      "lead.findFirst",
      "lead.update",
      "leadStatusHistory.create",
      "leadEvent.create",
      "auditLog.create",
    ]);
  });
});
