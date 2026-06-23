import { AuditAction, ConsentType, LeadEventType, LeadStatus, type Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/response";
import {
  asObject,
  normalizeEmail,
  normalizePhone,
  optionalBoolean,
  optionalObject,
  optionalString,
  optionalUuid,
  optionalUuidArray,
  requiredString,
} from "@/lib/api/validation";
import { createAuditLog, toAuditJson } from "@/lib/db/audit-logs";
import type { RequestMetadata } from "@/lib/db/events";
import { hashIpAddress } from "@/lib/db/events";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

export type LeadCreateInput = {
  name: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  consents: {
    marketingWhatsapp: boolean | null;
    aiProcessing: boolean | null;
    personalization: boolean | null;
  };
  context: {
    visitorSessionId: string | null;
    interestedUnitIds: string[];
    lastHotspotId: string | null;
  };
};

const dashboardLeadSelect = {
  id: true,
  projectId: true,
  name: true,
  email: true,
  phone: true,
  status: true,
  source: true,
  score: true,
  summary: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.LeadSelect;

export type DashboardLeadDto = Prisma.LeadGetPayload<{ select: typeof dashboardLeadSelect }>;

export type DashboardLeadStatusUpdateInput = {
  status: LeadStatus;
  reason: string | null;
};

function parseLeadStatus(value: unknown, fieldName: string) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is required.`, 400);
  }

  const normalized = value.trim().toUpperCase();

  if (!Object.values(LeadStatus).includes(normalized as LeadStatus)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is not supported.`, 400, {
      allowed: Object.values(LeadStatus),
    });
  }

  return normalized as LeadStatus;
}

export function parseDashboardLeadStatusUpdateInput(value: unknown): DashboardLeadStatusUpdateInput {
  const body = asObject(value);

  return {
    status: parseLeadStatus(body.status, "status"),
    reason: optionalString(body.reason, "reason", 500),
  };
}

export function parseLeadCreateInput(value: unknown): LeadCreateInput {
  const body = asObject(value);
  const consents = optionalObject(body.consents, "consents") ?? {};
  const context = optionalObject(body.context, "context") ?? {};
  const email = normalizeEmail(body.email, "email");
  const phone = normalizePhone(body.phone, "phone");

  if (!email && !phone) {
    throw new ApiError("VALIDATION_ERROR", "Either email or phone is required.", 400);
  }

  return {
    name: requiredString(body.name, "name", 160),
    email,
    phone,
    message: optionalString(body.message, "message", 2000),
    consents: {
      marketingWhatsapp: optionalBoolean(consents.marketingWhatsapp, "consents.marketingWhatsapp"),
      aiProcessing: optionalBoolean(consents.aiProcessing, "consents.aiProcessing"),
      personalization: optionalBoolean(consents.personalization, "consents.personalization"),
    },
    context: {
      visitorSessionId: optionalUuid(context.visitorSessionId, "context.visitorSessionId"),
      interestedUnitIds: optionalUuidArray(context.interestedUnitIds, "context.interestedUnitIds"),
      lastHotspotId: optionalUuid(context.lastHotspotId, "context.lastHotspotId"),
    },
  };
}

function consentRows(
  tenantId: string,
  leadId: string,
  visitorSessionId: string | null,
  input: LeadCreateInput,
  metadata: RequestMetadata,
): Prisma.ConsentRecordCreateManyInput[] {
  const source = "public_lead_api";
  const ipHash = hashIpAddress(metadata.ipAddress);
  const userAgent = optionalString(metadata.userAgent, "userAgent", 500);
  const rows: Prisma.ConsentRecordCreateManyInput[] = [];

  if (input.consents.marketingWhatsapp !== null) {
    rows.push({
      tenantId,
      leadId,
      visitorSessionId,
      consentType: ConsentType.MARKETING_WHATSAPP,
      granted: input.consents.marketingWhatsapp,
      source,
      ipHash,
      userAgent,
    });
  }

  if (input.consents.aiProcessing !== null) {
    rows.push({
      tenantId,
      leadId,
      visitorSessionId,
      consentType: ConsentType.AI_PROCESSING,
      granted: input.consents.aiProcessing,
      source,
      ipHash,
      userAgent,
    });
  }

  if (input.consents.personalization !== null) {
    rows.push({
      tenantId,
      leadId,
      visitorSessionId,
      consentType: ConsentType.PERSONALIZATION,
      granted: input.consents.personalization,
      source,
      ipHash,
      userAgent,
    });
  }

  return rows;
}

export async function createPublicLead(
  tenantId: string,
  projectId: string,
  input: LeadCreateInput,
  metadata: RequestMetadata,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    let visitorSessionId: string | null = null;

    if (input.context.visitorSessionId) {
      const visitorSession = await tx.visitorSession.findFirst({
        where: {
          id: input.context.visitorSessionId,
          tenantId,
          projectId,
        },
        select: { id: true },
      });

      if (!visitorSession) {
        throw new ApiError("VALIDATION_ERROR", "visitorSessionId does not belong to this project.", 400);
      }

      visitorSessionId = visitorSession.id;
    }

    if (input.context.lastHotspotId) {
      const hotspot = await tx.sceneHotspot.findFirst({
        where: {
          id: input.context.lastHotspotId,
          tenantId,
          projectId,
        },
        select: { id: true },
      });

      if (!hotspot) {
        throw new ApiError("VALIDATION_ERROR", "lastHotspotId does not belong to this project.", 400);
      }
    }

    if (input.context.interestedUnitIds.length > 0) {
      const unitCount = await tx.unit.count({
        where: {
          tenantId,
          projectId,
          id: { in: input.context.interestedUnitIds },
        },
      });

      if (unitCount !== input.context.interestedUnitIds.length) {
        throw new ApiError("VALIDATION_ERROR", "All interestedUnitIds must belong to this project.", 400);
      }
    }

    const lead = await tx.lead.create({
      data: {
        tenantId,
        projectId,
        visitorSessionId,
        name: input.name,
        email: input.email,
        phone: input.phone,
        message: input.message,
        source: "showroom",
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
      },
    });

    await tx.leadEvent.create({
      data: {
        tenantId,
        leadId: lead.id,
        eventType: LeadEventType.CREATED,
        payload: {
          source: "public_lead_api",
          lastHotspotId: input.context.lastHotspotId,
          interestedUnitIds: input.context.interestedUnitIds,
        },
      },
    });

    if (input.context.interestedUnitIds.length > 0) {
      await tx.leadInterest.createMany({
        data: input.context.interestedUnitIds.map((unitId) => ({
          tenantId,
          leadId: lead.id,
          unitId,
          source: "lead_form",
          intensity: 3,
        })),
      });
    }

    const rows = consentRows(tenantId, lead.id, visitorSessionId, input, metadata);

    if (rows.length > 0) {
      await tx.consentRecord.createMany({ data: rows });
    }

    await createAuditLog(tx, {
      tenantId,
      projectId,
      action: AuditAction.CREATE,
      entityType: "Lead",
      entityId: lead.id,
      after: {
        status: lead.status,
        source: "showroom",
        consentCount: rows.length,
      },
      requestId: metadata.requestId,
      metadata: { source: "public_leads_api" },
    });

    // TODO: Queue dummy lead scoring/summary job once TASK-CODEX-0401 worker foundation exists.
    return lead;
  });
}

export async function listDashboardLeads(tenantId: string, client: PrismaClientLike = prisma) {
  return client.lead.findMany({
    where: { tenantId },
    orderBy: { createdAt: "desc" },
    select: dashboardLeadSelect,
  });
}

export async function updateDashboardLeadStatus(
  tenantId: string,
  actorUserId: string,
  leadId: string,
  input: DashboardLeadStatusUpdateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    const before = await tx.lead.findFirst({
      where: { id: leadId, tenantId },
      select: dashboardLeadSelect,
    });

    if (!before) {
      throw new ApiError("LEAD_NOT_FOUND", "Lead was not found.", 404);
    }

    if (before.status === input.status) {
      throw new ApiError("VALIDATION_ERROR", "Lead status must change.", 400);
    }

    const lead = await tx.lead.update({
      where: { id: before.id },
      data: { status: input.status },
      select: dashboardLeadSelect,
    });

    await tx.leadStatusHistory.create({
      data: {
        tenantId,
        leadId: lead.id,
        fromStatus: before.status,
        toStatus: lead.status,
        changedByUserId: actorUserId,
        reason: input.reason,
      },
    });

    await tx.leadEvent.create({
      data: {
        tenantId,
        leadId: lead.id,
        eventType: LeadEventType.STATUS_CHANGED,
        createdByUserId: actorUserId,
        payload: {
          fromStatus: before.status,
          toStatus: lead.status,
          reason: input.reason,
        },
      },
    });

    await createAuditLog(tx, {
      tenantId,
      projectId: lead.projectId,
      actorUserId,
      action: AuditAction.STATUS_CHANGE,
      entityType: "Lead",
      entityId: lead.id,
      before: toAuditJson({ status: before.status }),
      after: toAuditJson({ status: lead.status }),
      requestId,
      metadata: { source: "dashboard_lead_status_update" },
    });

    return lead;
  });
}
