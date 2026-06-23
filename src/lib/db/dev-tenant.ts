import { ApiError } from "@/lib/api/response";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";

export const DEMO_TENANT_SLUG = "gpa-the-luxury-demo";

export type TenantContext = {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
};

// TEMPORARY LOCAL MVP ONLY.
// TODO: Replace this with authenticated tenant middleware that derives tenant context
// from a trusted session and tenant membership. Never trust client-provided tenantId.
export async function resolveDevTenantContext(client: PrismaClientLike = prisma): Promise<TenantContext> {
  const tenant =
    (await client.tenant.findUnique({
      where: { slug: DEMO_TENANT_SLUG },
      select: { id: true, slug: true, name: true },
    })) ??
    (await client.tenant.findFirst({
      orderBy: { createdAt: "asc" },
      select: { id: true, slug: true, name: true },
    }));

  if (!tenant) {
    throw new ApiError("TENANT_NOT_FOUND", "No tenant is available for local development.", 404);
  }

  return {
    tenantId: tenant.id,
    tenantSlug: tenant.slug,
    tenantName: tenant.name,
  };
}
