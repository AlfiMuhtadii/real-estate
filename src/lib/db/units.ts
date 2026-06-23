import { AuditAction, UnitStatus, type Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/response";
import { asObject, optionalString, optionalUuid, requiredString } from "@/lib/api/validation";
import { createAuditLog, toAuditJson } from "@/lib/db/audit-logs";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

const unitSelect = {
  id: true,
  projectId: true,
  propertyId: true,
  code: true,
  name: true,
  description: true,
  status: true,
  bedrooms: true,
  bathrooms: true,
  floor: true,
  building: true,
  areaSqm: true,
  priceAmount: true,
  currency: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UnitSelect;

export type UnitDto = Prisma.UnitGetPayload<{ select: typeof unitSelect }>;

export type DashboardUnitCreateInput = {
  projectId: string;
  propertyId: string;
  code: string;
  name: string;
  description: string | null;
  status: UnitStatus;
  bedrooms: number | null;
  bathrooms: string | null;
  floor: number | null;
  building: string | null;
  areaSqm: string | null;
  priceAmount: string | null;
  currency: string;
  statusReason: string | null;
  priceReason: string | null;
};

export type DashboardUnitUpdateInput = {
  code?: string;
  name?: string;
  description?: string | null;
  status?: UnitStatus;
  bedrooms?: number | null;
  bathrooms?: string | null;
  floor?: number | null;
  building?: string | null;
  areaSqm?: string | null;
  priceAmount?: string | null;
  currency?: string;
  statusReason?: string | null;
  priceReason?: string | null;
};

function hasOwn(value: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function requiredUuid(value: unknown, fieldName: string) {
  const normalized = optionalUuid(value, fieldName);

  if (!normalized) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is required.`, 400);
  }

  return normalized;
}

function parseUnitStatus(value: unknown, fieldName: string, fallback?: UnitStatus) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  if (typeof value !== "string") {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be a unit status.`, 400);
  }

  const normalized = value.trim().toUpperCase();

  if (!Object.values(UnitStatus).includes(normalized as UnitStatus)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is not supported.`, 400, {
      allowed: Object.values(UnitStatus),
    });
  }

  return normalized as UnitStatus;
}

function requiredUnitStatus(value: unknown, fieldName: string) {
  const status = parseUnitStatus(value, fieldName);

  if (!status) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is required.`, 400);
  }

  return status;
}

function optionalInteger(value: unknown, fieldName: string, min = 0, max = 10_000) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be an integer.`, 400);
  }

  return value;
}

function optionalDecimalString(value: unknown, fieldName: string, maxLength = 32) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const normalized = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : null;

  if (!normalized || normalized.length > maxLength || !/^\d+(?:\.\d+)?$/.test(normalized)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be a decimal number.`, 400);
  }

  return normalized;
}

function optionalCurrency(value: unknown, fieldName: string, fallback?: string) {
  const normalized = optionalString(value, fieldName, 12);

  return normalized ? normalized.toUpperCase() : fallback;
}

function normalizeUnitMutationError(error: unknown): never {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
    throw new ApiError("VALIDATION_ERROR", "Unit code already exists for this project.", 400);
  }

  throw error;
}

function decimalRecordValue(value: Prisma.Decimal | string | null | undefined) {
  return value === null || value === undefined ? null : value.toString();
}

export function parseDashboardUnitCreateInput(value: unknown): DashboardUnitCreateInput {
  const body = asObject(value);
  const status = parseUnitStatus(body.status, "status", UnitStatus.AVAILABLE) ?? UnitStatus.AVAILABLE;

  return {
    projectId: requiredUuid(body.projectId, "projectId"),
    propertyId: requiredUuid(body.propertyId, "propertyId"),
    code: requiredString(body.code, "code", 80),
    name: requiredString(body.name, "name", 160),
    description: optionalString(body.description, "description", 2000),
    status,
    bedrooms: optionalInteger(body.bedrooms, "bedrooms", 0, 20),
    bathrooms: optionalDecimalString(body.bathrooms, "bathrooms", 8),
    floor: optionalInteger(body.floor, "floor", -20, 300),
    building: optionalString(body.building, "building", 120),
    areaSqm: optionalDecimalString(body.areaSqm, "areaSqm", 16),
    priceAmount: optionalDecimalString(body.priceAmount, "priceAmount", 32),
    currency: optionalCurrency(body.currency, "currency", "IDR") ?? "IDR",
    statusReason: optionalString(body.statusReason, "statusReason", 500),
    priceReason: optionalString(body.priceReason, "priceReason", 500),
  };
}

export function parseDashboardUnitUpdateInput(value: unknown): DashboardUnitUpdateInput {
  const body = asObject(value);
  const input: DashboardUnitUpdateInput = {};
  let hasMutableField = false;

  if (hasOwn(body, "code")) {
    input.code = requiredString(body.code, "code", 80);
    hasMutableField = true;
  }
  if (hasOwn(body, "name")) {
    input.name = requiredString(body.name, "name", 160);
    hasMutableField = true;
  }
  if (hasOwn(body, "description")) {
    input.description = optionalString(body.description, "description", 2000);
    hasMutableField = true;
  }
  if (hasOwn(body, "status")) {
    input.status = requiredUnitStatus(body.status, "status");
    hasMutableField = true;
  }
  if (hasOwn(body, "bedrooms")) {
    input.bedrooms = optionalInteger(body.bedrooms, "bedrooms", 0, 20);
    hasMutableField = true;
  }
  if (hasOwn(body, "bathrooms")) {
    input.bathrooms = optionalDecimalString(body.bathrooms, "bathrooms", 8);
    hasMutableField = true;
  }
  if (hasOwn(body, "floor")) {
    input.floor = optionalInteger(body.floor, "floor", -20, 300);
    hasMutableField = true;
  }
  if (hasOwn(body, "building")) {
    input.building = optionalString(body.building, "building", 120);
    hasMutableField = true;
  }
  if (hasOwn(body, "areaSqm")) {
    input.areaSqm = optionalDecimalString(body.areaSqm, "areaSqm", 16);
    hasMutableField = true;
  }
  if (hasOwn(body, "priceAmount")) {
    input.priceAmount = optionalDecimalString(body.priceAmount, "priceAmount", 32);
    hasMutableField = true;
  }
  if (hasOwn(body, "currency")) {
    input.currency = requiredString(body.currency, "currency", 12).toUpperCase();
    hasMutableField = true;
  }
  if (hasOwn(body, "statusReason")) input.statusReason = optionalString(body.statusReason, "statusReason", 500);
  if (hasOwn(body, "priceReason")) input.priceReason = optionalString(body.priceReason, "priceReason", 500);

  if (!hasMutableField) {
    throw new ApiError("VALIDATION_ERROR", "At least one unit field is required.", 400);
  }

  return input;
}

export async function listDashboardUnits(
  tenantId: string,
  projectId?: string | null,
  client: PrismaClientLike = prisma,
) {
  return client.unit.findMany({
    where: {
      tenantId,
      ...(projectId ? { projectId } : {}),
    },
    orderBy: [{ projectId: "asc" }, { code: "asc" }],
    select: unitSelect,
  });
}

export async function createDashboardUnit(
  tenantId: string,
  actorUserId: string,
  input: DashboardUnitCreateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  try {
    return await client.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: { id: input.projectId, tenantId },
        select: { id: true },
      });

      if (!project) {
        throw new ApiError("PROJECT_NOT_FOUND", "Project was not found.", 404);
      }

      const property = await tx.property.findFirst({
        where: {
          id: input.propertyId,
          tenantId,
          projectId: input.projectId,
        },
        select: { id: true },
      });

      if (!property) {
        throw new ApiError("VALIDATION_ERROR", "propertyId does not belong to this project.", 400);
      }

      const unit = await tx.unit.create({
        data: {
          tenantId,
          projectId: input.projectId,
          propertyId: input.propertyId,
          code: input.code,
          name: input.name,
          description: input.description,
          status: input.status,
          bedrooms: input.bedrooms,
          bathrooms: input.bathrooms,
          floor: input.floor,
          building: input.building,
          areaSqm: input.areaSqm,
          priceAmount: input.priceAmount,
          currency: input.currency,
        },
        select: unitSelect,
      });

      await tx.unitStatusHistory.create({
        data: {
          tenantId,
          unitId: unit.id,
          fromStatus: null,
          toStatus: unit.status,
          changedByUserId: actorUserId,
          reason: input.statusReason,
        },
      });

      if (input.priceAmount) {
        await tx.unitPriceHistory.create({
          data: {
            tenantId,
            unitId: unit.id,
            amount: input.priceAmount,
            currency: unit.currency,
            changedByUserId: actorUserId,
            reason: input.priceReason,
          },
        });
      }

      await createAuditLog(tx, {
        tenantId,
        projectId: unit.projectId,
        actorUserId,
        action: AuditAction.CREATE,
        entityType: "Unit",
        entityId: unit.id,
        after: toAuditJson(unit),
        requestId,
        metadata: { source: "dashboard_unit_create" },
      });

      return unit;
    });
  } catch (error) {
    normalizeUnitMutationError(error);
  }
}

export async function updateDashboardUnit(
  tenantId: string,
  actorUserId: string,
  unitId: string,
  input: DashboardUnitUpdateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  try {
    return await client.$transaction(async (tx) => {
      const before = await tx.unit.findFirst({
        where: { id: unitId, tenantId },
        select: unitSelect,
      });

      if (!before) {
        throw new ApiError("UNIT_NOT_FOUND", "Unit was not found.", 404);
      }

      const data: Prisma.UnitUncheckedUpdateInput = {};

      if ("code" in input) data.code = input.code;
      if ("name" in input) data.name = input.name;
      if ("description" in input) data.description = input.description ?? null;
      if ("status" in input) data.status = input.status;
      if ("bedrooms" in input) data.bedrooms = input.bedrooms ?? null;
      if ("bathrooms" in input) data.bathrooms = input.bathrooms ?? null;
      if ("floor" in input) data.floor = input.floor ?? null;
      if ("building" in input) data.building = input.building ?? null;
      if ("areaSqm" in input) data.areaSqm = input.areaSqm ?? null;
      if ("priceAmount" in input) data.priceAmount = input.priceAmount ?? null;
      if ("currency" in input) data.currency = input.currency;

      const unit = await tx.unit.update({
        where: { id: before.id },
        data,
        select: unitSelect,
      });

      if (input.status && before.status !== unit.status) {
        await tx.unitStatusHistory.create({
          data: {
            tenantId,
            unitId: unit.id,
            fromStatus: before.status,
            toStatus: unit.status,
            changedByUserId: actorUserId,
            reason: input.statusReason ?? null,
          },
        });
      }

      const beforePrice = decimalRecordValue(before.priceAmount);
      const afterPrice = decimalRecordValue(unit.priceAmount);

      if ("priceAmount" in input && afterPrice && beforePrice !== afterPrice) {
        await tx.unitPriceHistory.create({
          data: {
            tenantId,
            unitId: unit.id,
            amount: afterPrice,
            currency: unit.currency,
            changedByUserId: actorUserId,
            reason: input.priceReason ?? null,
          },
        });
      }

      await createAuditLog(tx, {
        tenantId,
        projectId: unit.projectId,
        actorUserId,
        action: input.status && before.status !== unit.status ? AuditAction.STATUS_CHANGE : AuditAction.UPDATE,
        entityType: "Unit",
        entityId: unit.id,
        before: toAuditJson(before),
        after: toAuditJson(unit),
        requestId,
        metadata: { source: "dashboard_unit_update" },
      });

      return unit;
    });
  } catch (error) {
    normalizeUnitMutationError(error);
  }
}

const publicUnitBaseSelect = {
  id: true,
  projectId: true,
  code: true,
  name: true,
  description: true,
  status: true,
  bedrooms: true,
  bathrooms: true,
  floor: true,
  building: true,
  areaSqm: true,
  priceAmount: true,
  currency: true,
} satisfies Prisma.UnitSelect;

const publicRoomSelect = {
  id: true,
  unitId: true,
  slug: true,
  name: true,
  roomType: true,
  description: true,
  floor: true,
  areaSqm: true,
  displayOrder: true,
} satisfies Prisma.RoomSelect;

const publicUnitDetailSelect = {
  ...publicUnitBaseSelect,
  property: {
    select: {
      id: true,
      name: true,
      slug: true,
    },
  },
  rooms: {
    orderBy: { displayOrder: "asc" },
    select: publicRoomSelect,
  },
  sceneHotspots: {
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      roomId: true,
      galleryId: true,
      label: true,
      kind: true,
      position: true,
      payload: true,
      sortOrder: true,
      gallery: {
        select: {
          id: true,
          slug: true,
          title: true,
          description: true,
        },
      },
    },
  },
} satisfies Prisma.UnitSelect;

type PublicUnitBaseRecord = Prisma.UnitGetPayload<{ select: typeof publicUnitBaseSelect }>;
type PublicUnitDetailRecord = Prisma.UnitGetPayload<{ select: typeof publicUnitDetailSelect }>;

function decimalToString(value: Prisma.Decimal | null) {
  return value ? value.toString() : null;
}

function toPublicUnitSummary(unit: PublicUnitBaseRecord) {
  return {
    id: unit.id,
    projectId: unit.projectId,
    code: unit.code,
    name: unit.name,
    description: unit.description,
    status: unit.status,
    bedrooms: unit.bedrooms,
    bathrooms: decimalToString(unit.bathrooms),
    floor: unit.floor,
    building: unit.building,
    areaSqm: decimalToString(unit.areaSqm),
    priceAmount: decimalToString(unit.priceAmount),
    currency: unit.currency,
  };
}

function toPublicRoom(room: PublicUnitDetailRecord["rooms"][number]) {
  return {
    id: room.id,
    unitId: room.unitId,
    slug: room.slug,
    name: room.name,
    roomType: room.roomType,
    description: room.description,
    floor: room.floor,
    areaSqm: decimalToString(room.areaSqm),
    displayOrder: room.displayOrder,
  };
}

export function toPublicUnitDetail(unit: PublicUnitDetailRecord) {
  const galleryMap = new Map<string, NonNullable<PublicUnitDetailRecord["sceneHotspots"][number]["gallery"]>>();

  for (const hotspot of unit.sceneHotspots) {
    if (hotspot.gallery) {
      galleryMap.set(hotspot.gallery.id, hotspot.gallery);
    }
  }

  return {
    ...toPublicUnitSummary(unit),
    property: unit.property,
    rooms: unit.rooms.map(toPublicRoom),
    galleries: Array.from(galleryMap.values()),
    hotspots: unit.sceneHotspots.map((hotspot) => ({
      id: hotspot.id,
      roomId: hotspot.roomId,
      galleryId: hotspot.galleryId,
      label: hotspot.label,
      kind: hotspot.kind,
      position: hotspot.position,
      payload: hotspot.payload,
      sortOrder: hotspot.sortOrder,
    })),
  };
}

export type PublicUnitSummary = ReturnType<typeof toPublicUnitSummary>;
export type PublicUnitDetail = ReturnType<typeof toPublicUnitDetail>;

export async function listPublicProjectUnits(
  tenantId: string,
  projectId: string,
  client: PrismaClientLike = prisma,
): Promise<PublicUnitSummary[]> {
  const units = await client.unit.findMany({
    where: {
      tenantId,
      projectId,
      status: { not: "HIDDEN" },
    },
    orderBy: [{ floor: "asc" }, { code: "asc" }],
    select: publicUnitBaseSelect,
  });

  return units.map(toPublicUnitSummary);
}

export async function getPublicProjectUnitById(
  tenantId: string,
  projectId: string,
  unitId: string,
  client: PrismaClientLike = prisma,
): Promise<PublicUnitDetail | null> {
  const unit = await client.unit.findFirst({
    where: {
      id: unitId,
      tenantId,
      projectId,
      status: { not: "HIDDEN" },
    },
    select: publicUnitDetailSelect,
  });

  return unit ? toPublicUnitDetail(unit) : null;
}
