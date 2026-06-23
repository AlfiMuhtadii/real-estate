import { ApiError } from "@/lib/api/response";
import { requiredSlug } from "@/lib/api/validation";
import { resolveDevTenantContext } from "@/lib/db/dev-tenant";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";
import { getPublicProjectBySlug, type ProjectDto } from "@/lib/db/projects";

export type PublicProjectAccess = {
  tenantId: string;
  tenantSlug: string;
  project: ProjectDto;
};

export async function requirePublicProjectAccess(
  rawSlug: string,
  client: PrismaClientLike = prisma,
): Promise<PublicProjectAccess> {
  const slug = requiredSlug(rawSlug, "slug");

  // TODO: Replace demo tenant resolution with verified host/custom-domain tenant mapping.
  const tenant = await resolveDevTenantContext(client);
  const project = await getPublicProjectBySlug(tenant.tenantId, slug, client);

  if (!project) {
    throw new ApiError("PROJECT_NOT_FOUND", "Project was not found.", 404);
  }

  return {
    tenantId: tenant.tenantId,
    tenantSlug: tenant.tenantSlug,
    project,
  };
}
