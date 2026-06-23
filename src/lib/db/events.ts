import { createHash } from "node:crypto";
import { AuditAction, InteractionEventType, type Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/response";
import { asObject, optionalObject, optionalString, optionalUuid, requiredString } from "@/lib/api/validation";
import { createAuditLog } from "@/lib/db/audit-logs";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

const eventTypeByInput: Record<string, InteractionEventType> = {
  scene_loaded: "SCENE_LOADED",
  hotspot_clicked: "HOTSPOT_CLICKED",
  gallery_opened: "GALLERY_OPENED",
  unit_viewed: "UNIT_VIEWED",
  lead_submitted: "LEAD_SUBMITTED",
  concierge_requested: "CONCIERGE_REQUESTED",
};

export type RequestMetadata = {
  requestId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
};

export type InteractionEventInput = {
  anonymousId: string;
  eventType: InteractionEventType;
  payload: Prisma.InputJsonObject | null;
  hotspotId: string | null;
  roomId: string | null;
  unitId: string | null;
};

export function hashIpAddress(ipAddress?: string | null) {
  if (!ipAddress) {
    return null;
  }

  return createHash("sha256").update(ipAddress).digest("hex");
}

export function parseInteractionEventInput(value: unknown): InteractionEventInput {
  const body = asObject(value);
  const eventTypeRaw = requiredString(body.eventType, "eventType", 80);
  const eventType = eventTypeByInput[eventTypeRaw];

  if (!eventType) {
    throw new ApiError("VALIDATION_ERROR", "eventType is not supported.", 400, {
      eventType: eventTypeRaw,
    });
  }

  return {
    anonymousId: requiredString(body.anonymousId, "anonymousId", 160),
    eventType,
    payload: optionalObject(body.payload, "payload") as Prisma.InputJsonObject | null,
    hotspotId: optionalUuid(body.hotspotId, "hotspotId"),
    roomId: optionalUuid(body.roomId, "roomId"),
    unitId: optionalUuid(body.unitId, "unitId"),
  };
}

export async function createPublicInteractionEvent(
  tenantId: string,
  projectId: string,
  input: InteractionEventInput,
  metadata: RequestMetadata,
  client: PrismaClientLike = prisma,
) {
  return client.$transaction(async (tx) => {
    if (input.hotspotId) {
      const hotspot = await tx.sceneHotspot.findFirst({
        where: { id: input.hotspotId, tenantId, projectId },
        select: { id: true },
      });

      if (!hotspot) {
        throw new ApiError("VALIDATION_ERROR", "hotspotId does not belong to this project.", 400);
      }
    }

    if (input.roomId) {
      const room = await tx.room.findFirst({
        where: { id: input.roomId, tenantId, projectId },
        select: { id: true },
      });

      if (!room) {
        throw new ApiError("VALIDATION_ERROR", "roomId does not belong to this project.", 400);
      }
    }

    if (input.unitId) {
      const unit = await tx.unit.findFirst({
        where: { id: input.unitId, tenantId, projectId },
        select: { id: true },
      });

      if (!unit) {
        throw new ApiError("VALIDATION_ERROR", "unitId does not belong to this project.", 400);
      }
    }

    const visitorSession = await tx.visitorSession.upsert({
      where: {
        tenantId_anonymousId: {
          tenantId,
          anonymousId: input.anonymousId,
        },
      },
      create: {
        tenantId,
        projectId,
        anonymousId: input.anonymousId,
        ipHash: hashIpAddress(metadata.ipAddress),
        userAgent: optionalString(metadata.userAgent, "userAgent", 500),
      },
      update: {
        lastSeenAt: new Date(),
        userAgent: optionalString(metadata.userAgent, "userAgent", 500),
      },
      select: { id: true },
    });

    const data: Prisma.InteractionEventUncheckedCreateInput = {
      tenantId,
      projectId,
      visitorSessionId: visitorSession.id,
      eventType: input.eventType,
      hotspotId: input.hotspotId,
      roomId: input.roomId,
      unitId: input.unitId,
    };

    if (input.payload !== null) {
      data.payload = input.payload;
    }

    const event = await tx.interactionEvent.create({
      data,
      select: {
        id: true,
        eventType: true,
        createdAt: true,
        visitorSessionId: true,
      },
    });

    await createAuditLog(tx, {
      tenantId,
      projectId,
      action: AuditAction.CREATE,
      entityType: "InteractionEvent",
      entityId: event.id,
      after: {
        eventType: event.eventType,
        visitorSessionId: event.visitorSessionId,
      },
      requestId: metadata.requestId,
      metadata: { source: "public_events_api" },
    });

    return event;
  });
}
