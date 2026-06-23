import { AuditAction, ProjectStatus, type Prisma } from "@prisma/client";
import { ApiError } from "@/lib/api/response";
import { asObject, optionalString, requiredSlug, requiredString } from "@/lib/api/validation";
import { createAuditLog, toAuditJson } from "@/lib/db/audit-logs";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

const projectSelect = {
  id: true,
  name: true,
  slug: true,
  status: true,
  shortDescription: true,
  longDescription: true,
  locationName: true,
  city: true,
  country: true,
  currency: true,
  brandName: true,
  publishedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ProjectSelect;

export type ProjectDto = Prisma.ProjectGetPayload<{ select: typeof projectSelect }>;

export type DashboardProjectCreateInput = {
  name: string;
  slug: string;
  status: ProjectStatus;
  shortDescription: string | null;
  longDescription: string | null;
  locationName: string | null;
  city: string | null;
  country: string;
  currency: string;
  brandName: string | null;
};

export type DashboardProjectUpdateInput = {
  name?: string;
  slug?: string;
  status?: ProjectStatus;
  shortDescription?: string | null;
  longDescription?: string | null;
  locationName?: string | null;
  city?: string | null;
  country?: string;
  currency?: string;
  brandName?: string | null;
};

function hasOwn(value: Record<string, unknown>, key: string) {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function parseProjectStatus(value: unknown, fieldName: string, fallback?: ProjectStatus) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  if (typeof value !== "string") {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} must be a project status.`, 400);
  }

  const normalized = value.trim().toUpperCase();

  if (!Object.values(ProjectStatus).includes(normalized as ProjectStatus)) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is not supported.`, 400, {
      allowed: Object.values(ProjectStatus),
    });
  }

  return normalized as ProjectStatus;
}

function requiredProjectStatus(value: unknown, fieldName: string) {
  const status = parseProjectStatus(value, fieldName);

  if (!status) {
    throw new ApiError("VALIDATION_ERROR", `${fieldName} is required.`, 400);
  }

  return status;
}

function requiredCurrency(value: unknown, fieldName: string) {
  return requiredString(value, fieldName, 12).toUpperCase();
}

function requiredCountry(value: unknown, fieldName: string) {
  return requiredString(value, fieldName, 80);
}

function publishedAtForCreate(status: ProjectStatus) {
  return status === ProjectStatus.PUBLISHED ? new Date() : null;
}

function applyProjectPublishState(
  data: Prisma.ProjectUncheckedUpdateInput,
  before: ProjectDto,
  status: ProjectStatus | undefined,
) {
  if (!status) {
    return;
  }

  if (status === ProjectStatus.PUBLISHED && !before.publishedAt) {
    data.publishedAt = new Date();
  }

  if (status !== ProjectStatus.PUBLISHED) {
    data.publishedAt = null;
  }
}

function normalizeProjectMutationError(error: unknown): never {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
    throw new ApiError("VALIDATION_ERROR", "Project slug already exists for this tenant.", 400);
  }

  throw error;
}

export function parseDashboardProjectCreateInput(value: unknown): DashboardProjectCreateInput {
  const body = asObject(value);
  const status = parseProjectStatus(body.status, "status", ProjectStatus.DRAFT) ?? ProjectStatus.DRAFT;

  return {
    name: requiredString(body.name, "name", 160),
    slug: requiredSlug(body.slug, "slug", 120),
    status,
    shortDescription: optionalString(body.shortDescription, "shortDescription", 500),
    longDescription: optionalString(body.longDescription, "longDescription", 4000),
    locationName: optionalString(body.locationName, "locationName", 255),
    city: optionalString(body.city, "city", 120),
    country: optionalString(body.country, "country", 80) ?? "Indonesia",
    currency: (optionalString(body.currency, "currency", 12) ?? "IDR").toUpperCase(),
    brandName: optionalString(body.brandName, "brandName", 160),
  };
}

export function parseDashboardProjectUpdateInput(value: unknown): DashboardProjectUpdateInput {
  const body = asObject(value);
  const input: DashboardProjectUpdateInput = {};

  if (hasOwn(body, "name")) input.name = requiredString(body.name, "name", 160);
  if (hasOwn(body, "slug")) input.slug = requiredSlug(body.slug, "slug", 120);
  if (hasOwn(body, "status")) input.status = requiredProjectStatus(body.status, "status");
  if (hasOwn(body, "shortDescription")) {
    input.shortDescription = optionalString(body.shortDescription, "shortDescription", 500);
  }
  if (hasOwn(body, "longDescription")) input.longDescription = optionalString(body.longDescription, "longDescription", 4000);
  if (hasOwn(body, "locationName")) input.locationName = optionalString(body.locationName, "locationName", 255);
  if (hasOwn(body, "city")) input.city = optionalString(body.city, "city", 120);
  if (hasOwn(body, "country")) input.country = requiredCountry(body.country, "country");
  if (hasOwn(body, "currency")) input.currency = requiredCurrency(body.currency, "currency");
  if (hasOwn(body, "brandName")) input.brandName = optionalString(body.brandName, "brandName", 160);

  if (Object.keys(input).length === 0) {
    throw new ApiError("VALIDATION_ERROR", "At least one project field is required.", 400);
  }

  return input;
}

export async function listDashboardProjects(tenantId: string, client: PrismaClientLike = prisma) {
  return client.project.findMany({
    where: { tenantId },
    orderBy: { createdAt: "desc" },
    select: projectSelect,
  });
}

export async function getDashboardProjectById(
  tenantId: string,
  projectId: string,
  client: PrismaClientLike = prisma,
) {
  return client.project.findFirst({
    where: { id: projectId, tenantId },
    select: projectSelect,
  });
}

export async function getPublicProjectBySlug(
  tenantId: string,
  slug: string,
  client: PrismaClientLike = prisma,
) {
  return client.project.findFirst({
    where: {
      tenantId,
      slug,
      status: "PUBLISHED",
    },
    select: projectSelect,
  });
}

export async function createDashboardProject(
  tenantId: string,
  actorUserId: string,
  input: DashboardProjectCreateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  try {
    return await client.$transaction(async (tx) => {
      const project = await tx.project.create({
        data: {
          tenantId,
          name: input.name,
          slug: input.slug,
          status: input.status,
          shortDescription: input.shortDescription,
          longDescription: input.longDescription,
          locationName: input.locationName,
          city: input.city,
          country: input.country,
          currency: input.currency,
          brandName: input.brandName,
          createdByUserId: actorUserId,
          publishedAt: publishedAtForCreate(input.status),
        },
        select: projectSelect,
      });

      await createAuditLog(tx, {
        tenantId,
        projectId: project.id,
        actorUserId,
        action: input.status === ProjectStatus.PUBLISHED ? AuditAction.PUBLISH : AuditAction.CREATE,
        entityType: "Project",
        entityId: project.id,
        after: toAuditJson(project),
        requestId,
        metadata: { source: "dashboard_project_create" },
      });

      return project;
    });
  } catch (error) {
    normalizeProjectMutationError(error);
  }
}

export async function updateDashboardProject(
  tenantId: string,
  actorUserId: string,
  projectId: string,
  input: DashboardProjectUpdateInput,
  requestId: string,
  client: PrismaClientLike = prisma,
) {
  try {
    return await client.$transaction(async (tx) => {
      const before = await tx.project.findFirst({
        where: { id: projectId, tenantId },
        select: projectSelect,
      });

      if (!before) {
        throw new ApiError("PROJECT_NOT_FOUND", "Project was not found.", 404);
      }

      const data: Prisma.ProjectUncheckedUpdateInput = {};

      if ("name" in input) data.name = input.name;
      if ("slug" in input) data.slug = input.slug;
      if ("status" in input) data.status = input.status;
      if ("shortDescription" in input) data.shortDescription = input.shortDescription ?? null;
      if ("longDescription" in input) data.longDescription = input.longDescription ?? null;
      if ("locationName" in input) data.locationName = input.locationName ?? null;
      if ("city" in input) data.city = input.city ?? null;
      if ("country" in input) data.country = input.country;
      if ("currency" in input) data.currency = input.currency;
      if ("brandName" in input) data.brandName = input.brandName ?? null;
      applyProjectPublishState(data, before, input.status);

      const project = await tx.project.update({
        where: { id: before.id },
        data,
        select: projectSelect,
      });

      const action =
        before.status !== ProjectStatus.PUBLISHED && project.status === ProjectStatus.PUBLISHED
          ? AuditAction.PUBLISH
          : AuditAction.UPDATE;

      await createAuditLog(tx, {
        tenantId,
        projectId: project.id,
        actorUserId,
        action,
        entityType: "Project",
        entityId: project.id,
        before: toAuditJson(before),
        after: toAuditJson(project),
        requestId,
        metadata: { source: "dashboard_project_update" },
      });

      return project;
    });
  } catch (error) {
    normalizeProjectMutationError(error);
  }
}
