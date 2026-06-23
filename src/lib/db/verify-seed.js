const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const tenantSlug = "gpa-the-luxury-demo";
const projectSlug = "gpa-the-luxury-residences";
const expectedPermissionKeys = [
  "project:read",
  "project:write",
  "unit:read",
  "unit:write",
  "scene:read",
  "scene:write",
  "lead:read",
  "lead:write",
  "gallery:write",
  "media:write"
];

async function countRolePermissions(tenantId, roleSlug, permissionKeys) {
  return prisma.rolePermission.count({
    where: {
      tenantId,
      role: {
        is: {
          slug: roleSlug
        }
      },
      permission: {
        is: {
          key: {
            in: permissionKeys
          }
        }
      }
    }
  });
}

async function countSeedRecords() {
  const tenant = await prisma.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { id: true, name: true, slug: true }
  });

  if (!tenant) {
    return { tenant: 0 };
  }

  const project = await prisma.project.findUnique({
    where: {
      tenantId_slug: {
        tenantId: tenant.id,
        slug: projectSlug
      }
    },
    select: { id: true, name: true, slug: true, status: true }
  });

  const whereTenant = { tenantId: tenant.id };
  const whereProject = project ? { tenantId: tenant.id, projectId: project.id } : whereTenant;

  return {
    tenant: 1,
    project: project ? 1 : 0,
    publishedProjects: project?.status === "PUBLISHED" ? 1 : 0,
    permissions: await prisma.permission.count({
      where: {
        key: {
          in: expectedPermissionKeys
        }
      }
    }),
    ownerGalleryMediaPermissions: await countRolePermissions(tenant.id, "owner", ["gallery:write", "media:write"]),
    adminGalleryMediaPermissions: await countRolePermissions(tenant.id, "admin", ["gallery:write", "media:write"]),
    marketingGalleryMediaPermissions: await countRolePermissions(tenant.id, "marketing_manager", [
      "gallery:write",
      "media:write"
    ]),
    units: await prisma.unit.count({ where: whereProject }),
    sceneConfigs: await prisma.sceneConfig.count({ where: whereProject }),
    sceneHotspots: await prisma.sceneHotspot.count({ where: whereProject }),
    leads: await prisma.lead.count({ where: whereProject }),
    consentRecords: await prisma.consentRecord.count({ where: whereTenant })
  };
}

function assertMinimumCounts(counts) {
  const expected = {
    tenant: 1,
    project: 1,
    publishedProjects: 1,
    permissions: expectedPermissionKeys.length,
    ownerGalleryMediaPermissions: 2,
    adminGalleryMediaPermissions: 2,
    marketingGalleryMediaPermissions: 2,
    units: 3,
    sceneConfigs: 1,
    sceneHotspots: 3,
    leads: 1,
    consentRecords: 3
  };

  const failures = Object.entries(expected).filter(([key, minimum]) => counts[key] < minimum);

  if (failures.length > 0) {
    const details = failures.map(([key, minimum]) => `${key}: expected >= ${minimum}, got ${counts[key] ?? 0}`);
    throw new Error(`Seed verification failed: ${details.join("; ")}`);
  }
}

async function main() {
  const counts = await countSeedRecords();
  assertMinimumCounts(counts);
  console.log(JSON.stringify({ ok: true, counts }, null, 2));
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
