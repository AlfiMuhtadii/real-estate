import type { PrismaClient } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { createPublicLead, parseLeadCreateInput } from "@/lib/db/leads";

describe("lead creation service", () => {
  it("normalizes lead payload and requires contact information", () => {
    expect(() =>
      parseLeadCreateInput({
        name: "No Contact",
        consents: { aiProcessing: true },
      }),
    ).toThrow("Either email or phone is required.");

    const input = parseLeadCreateInput({
      name: "  Demo Lead  ",
      email: "LEAD@example.COM",
      phone: " +62 800 000 0000 ",
      message: " Interested ",
      consents: {
        marketingWhatsapp: true,
        aiProcessing: true,
        personalization: false,
      },
      context: {
        interestedUnitIds: ["10000000-0000-4000-8000-000000000701"],
      },
    });

    expect(input).toMatchObject({
      name: "Demo Lead",
      email: "lead@example.com",
      phone: "+628000000000",
      message: "Interested",
      consents: {
        marketingWhatsapp: true,
        aiProcessing: true,
        personalization: false,
      },
      context: {
        interestedUnitIds: ["10000000-0000-4000-8000-000000000701"],
      },
    });
  });

  it("creates lead records inside tenant and project scope", async () => {
    const operations: string[] = [];
    const tx = {
      unit: {
        count: async () => {
          operations.push("unit.count");
          return 1;
        },
      },
      lead: {
        create: async (args: unknown) => {
          operations.push("lead.create");
          expect(args).toEqual(
            expect.objectContaining({
              data: expect.objectContaining({
                tenantId: "tenant_1",
                projectId: "project_1",
                email: "lead@example.com",
              }),
            }),
          );
          return {
            id: "10000000-0000-4000-8000-000000009999",
            name: "Lead",
            email: "lead@example.com",
            phone: null,
            status: "NEW",
            createdAt: new Date("2026-06-20T00:00:00.000Z"),
          };
        },
      },
      leadEvent: {
        create: async () => {
          operations.push("leadEvent.create");
        },
      },
      leadInterest: {
        createMany: async () => {
          operations.push("leadInterest.createMany");
        },
      },
      consentRecord: {
        createMany: async () => {
          operations.push("consentRecord.createMany");
        },
      },
      auditLog: {
        create: async () => {
          operations.push("auditLog.create");
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClient;

    const lead = await createPublicLead(
      "tenant_1",
      "project_1",
      parseLeadCreateInput({
        name: "Lead",
        email: "lead@example.com",
        consents: {
          marketingWhatsapp: true,
          aiProcessing: true,
        },
        context: {
          interestedUnitIds: ["10000000-0000-4000-8000-000000000701"],
        },
      }),
      { requestId: "req_1" },
      client,
    );

    expect(lead.id).toBe("10000000-0000-4000-8000-000000009999");
    expect(operations).toEqual([
      "unit.count",
      "lead.create",
      "leadEvent.create",
      "leadInterest.createMany",
      "consentRecord.createMany",
      "auditLog.create",
    ]);
  });
});
