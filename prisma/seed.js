const { PrismaClient } = require("@prisma/client");
const { scryptSync } = require("crypto");

const prisma = new PrismaClient();

const ids = {
  tenant: "10000000-0000-4000-8000-000000000001",
  adminUser: "10000000-0000-4000-8000-000000000101",
  salesUser: "10000000-0000-4000-8000-000000000102",
  adminTenantUser: "10000000-0000-4000-8000-000000000211",
  salesTenantUser: "10000000-0000-4000-8000-000000000212",
  ownerRole: "10000000-0000-4000-8000-000000000201",
  salesRole: "10000000-0000-4000-8000-000000000202",
  adminRole: "10000000-0000-4000-8000-000000000203",
  marketingManagerRole: "10000000-0000-4000-8000-000000000204",
  project: "10000000-0000-4000-8000-000000000501",
  property: "10000000-0000-4000-8000-000000000601",
  unitA: "10000000-0000-4000-8000-000000000701",
  unitB: "10000000-0000-4000-8000-000000000702",
  unitC: "10000000-0000-4000-8000-000000000703",
  scene: "10000000-0000-4000-8000-000000001101",
  gallery: "10000000-0000-4000-8000-000000001201",
  visitorSession: "10000000-0000-4000-8000-000000001401",
  lead: "10000000-0000-4000-8000-000000001501",
  marketingConsent: "10000000-0000-4000-8000-000000001701",
  leadSummaryJob: "10000000-0000-4000-8000-000000001801",
  messageTemplateIntro: "10000000-0000-4000-8000-000000001901",
  messageTemplateVisit: "10000000-0000-4000-8000-000000001902",
  messageTemplateBrochure: "10000000-0000-4000-8000-000000001903"
};

const permissionRows = [
  ["10000000-0000-4000-8000-000000000301", "project:read", "Read project CMS data"],
  ["10000000-0000-4000-8000-000000000302", "project:write", "Create and update projects"],
  ["10000000-0000-4000-8000-000000000303", "unit:write", "Manage unit inventory"],
  ["10000000-0000-4000-8000-000000000304", "scene:write", "Manage scene config"],
  ["10000000-0000-4000-8000-000000000305", "lead:read", "Read leads"],
  ["10000000-0000-4000-8000-000000000306", "lead:write", "Manage lead follow-up"],
  ["10000000-0000-4000-8000-000000000307", "unit:read", "Read unit inventory"],
  ["10000000-0000-4000-8000-000000000308", "scene:read", "Read scene config"],
  ["10000000-0000-4000-8000-000000000309", "gallery:write", "Manage project galleries and gallery items"],
  ["10000000-0000-4000-8000-000000000310", "media:write", "Manage media asset metadata"]
];

const marketingManagerPermissionKeys = new Set([
  "project:read",
  "project:write",
  "unit:read",
  "scene:read",
  "scene:write",
  "lead:read",
  "lead:write",
  "gallery:write",
  "media:write"
]);

const salesPermissionKeys = new Set([
  "project:read",
  "project:write",
  "unit:read",
  "unit:write",
  "scene:read",
  "scene:write",
  "lead:read",
  "lead:write"
]);

function rolePermissionRowsFor(roleId, idPrefix, rows) {
  return rows.map(([permissionId], index) => ({
    id: `10000000-0000-4000-8000-000000000${idPrefix}${String(index + 1).padStart(2, "0")}`,
    tenantId: ids.tenant,
    roleId,
    permissionId
  }));
}

const demoDashboardPasswords = {
  admin: "DemoAdmin123!",
  sales: "DemoSales123!"
};

function dashboardPasswordHash(password, email) {
  const salt = Buffer.from(`dashboard-demo:${email}`).toString("base64url");
  const hash = scryptSync(password, salt, 64, {
    cost: 16384,
    blockSize: 8,
    parallelization: 1,
    maxmem: 64 * 1024 * 1024
  }).toString("base64url");

  return ["scrypt", "1", "16384", "8", "1", salt, hash].join("$");
}

const roomRows = [
  ["10000000-0000-4000-8000-000000000801", "arrival-lobby", "Arrival Lobby", null, 0],
  ["10000000-0000-4000-8000-000000000802", "grand-living", "Grand Living", ids.unitA, 1],
  ["10000000-0000-4000-8000-000000000803", "chef-kitchen", "Chef Kitchen", ids.unitA, 2],
  ["10000000-0000-4000-8000-000000000804", "primary-suite", "Primary Suite", ids.unitA, 3],
  ["10000000-0000-4000-8000-000000000805", "ensuite-bath", "Ensuite Bath", ids.unitA, 4],
  ["10000000-0000-4000-8000-000000000806", "sky-balcony", "Sky Balcony", ids.unitB, 5],
  ["10000000-0000-4000-8000-000000000807", "private-office", "Private Office", ids.unitB, 6],
  ["10000000-0000-4000-8000-000000000808", "pool-deck", "Pool Deck", ids.unitC, 7]
];

const mediaRows = [
  ["10000000-0000-4000-8000-000000000901", "arrival-lobby.jpg", "Arrival Lobby", "IMAGE"],
  ["10000000-0000-4000-8000-000000000902", "grand-living.jpg", "Grand Living", "IMAGE"],
  ["10000000-0000-4000-8000-000000000903", "chef-kitchen.jpg", "Chef Kitchen", "IMAGE"],
  ["10000000-0000-4000-8000-000000000904", "primary-suite.jpg", "Primary Suite", "IMAGE"],
  ["10000000-0000-4000-8000-000000000905", "ensuite-bath.jpg", "Ensuite Bath", "IMAGE"],
  ["10000000-0000-4000-8000-000000000906", "sky-balcony.jpg", "Sky Balcony", "IMAGE"],
  ["10000000-0000-4000-8000-000000000907", "pool-deck.jpg", "Pool Deck", "IMAGE"],
  ["10000000-0000-4000-8000-000000000908", "master-floorplan.png", "Master Floorplan", "FLOORPLAN"]
];

async function main() {
  await prisma.$transaction(async (tx) => {
    await tx.tenant.upsert({
      where: { slug: "gpa-the-luxury-demo" },
      create: {
        id: ids.tenant,
        name: "Gpa The Luxury Demo",
        slug: "gpa-the-luxury-demo",
        status: "ACTIVE",
        country: "ID",
        locale: "id-ID",
        currency: "IDR"
      },
      update: {
        name: "Gpa The Luxury Demo",
        status: "ACTIVE"
      }
    });

    await tx.user.upsert({
      where: { email: "admin@gpatheluxury.example" },
      create: {
        id: ids.adminUser,
        email: "admin@gpatheluxury.example",
        name: "Admin Demo",
        passwordHash: dashboardPasswordHash(demoDashboardPasswords.admin, "admin@gpatheluxury.example"),
        isActive: true
      },
      update: {
        name: "Admin Demo",
        passwordHash: dashboardPasswordHash(demoDashboardPasswords.admin, "admin@gpatheluxury.example"),
        isActive: true
      }
    });

    await tx.user.upsert({
      where: { email: "sales@gpatheluxury.example" },
      create: {
        id: ids.salesUser,
        email: "sales@gpatheluxury.example",
        name: "Sales Concierge Demo",
        passwordHash: dashboardPasswordHash(demoDashboardPasswords.sales, "sales@gpatheluxury.example"),
        isActive: true
      },
      update: {
        name: "Sales Concierge Demo",
        passwordHash: dashboardPasswordHash(demoDashboardPasswords.sales, "sales@gpatheluxury.example"),
        isActive: true
      }
    });

    await tx.role.createMany({
      skipDuplicates: true,
      data: [
        {
          id: ids.ownerRole,
          tenantId: ids.tenant,
          name: "Owner",
          slug: "owner",
          description: "Full tenant administration",
          isSystem: true
        },
        {
          id: ids.salesRole,
          tenantId: ids.tenant,
          name: "Sales Concierge",
          slug: "sales-concierge",
          description: "Lead and viewing workflow",
          isSystem: true
        },
        {
          id: ids.adminRole,
          tenantId: ids.tenant,
          name: "Admin",
          slug: "admin",
          description: "Tenant administration without owner-level billing controls",
          isSystem: true
        },
        {
          id: ids.marketingManagerRole,
          tenantId: ids.tenant,
          name: "Marketing Manager",
          slug: "marketing_manager",
          description: "Project, scene, lead, gallery, and media CMS workflow",
          isSystem: true
        }
      ]
    });

    await tx.permission.createMany({
      skipDuplicates: true,
      data: permissionRows.map(([id, key, description]) => ({ id, key, description }))
    });

    await tx.tenantUser.createMany({
      skipDuplicates: true,
      data: [
        {
          id: ids.adminTenantUser,
          tenantId: ids.tenant,
          userId: ids.adminUser,
          roleId: ids.ownerRole,
          displayName: "Admin Demo"
        },
        {
          id: ids.salesTenantUser,
          tenantId: ids.tenant,
          userId: ids.salesUser,
          roleId: ids.salesRole,
          displayName: "Sales Concierge Demo"
        }
      ]
    });

    await tx.rolePermission.createMany({
      skipDuplicates: true,
      data: [
        ...rolePermissionRowsFor(ids.ownerRole, "4", permissionRows),
        ...rolePermissionRowsFor(
          ids.salesRole,
          "5",
          permissionRows.filter(([, key]) => salesPermissionKeys.has(key))
        ),
        ...rolePermissionRowsFor(ids.adminRole, "6", permissionRows),
        ...rolePermissionRowsFor(
          ids.marketingManagerRole,
          "7",
          permissionRows.filter(([, key]) => marketingManagerPermissionKeys.has(key))
        )
      ]
    });

    await tx.project.upsert({
      where: {
        tenantId_slug: {
          tenantId: ids.tenant,
          slug: "gpa-the-luxury-residences"
        }
      },
      create: {
        id: ids.project,
        tenantId: ids.tenant,
        name: "Gpa The Luxury Residences",
        slug: "gpa-the-luxury-residences",
        status: "PUBLISHED",
        shortDescription: "Hunian premium dengan showroom Blueprint Neon.",
        longDescription:
          "Demo multi-tenant untuk pengalaman penjualan properti mewah berbasis WebGL, CRM, AI lead intelligence, dan concierge workflow.",
        locationName: "Jakarta Selatan",
        city: "Jakarta",
        country: "Indonesia",
        currency: "IDR",
        brandName: "Gpa The Luxury",
        createdByUserId: ids.adminUser,
        publishedAt: new Date("2026-06-20T00:00:00.000Z")
      },
      update: {
        name: "Gpa The Luxury Residences",
        status: "PUBLISHED",
        publishedAt: new Date("2026-06-20T00:00:00.000Z")
      }
    });

    await tx.property.createMany({
      skipDuplicates: true,
      data: [
        {
          id: ids.property,
          tenantId: ids.tenant,
          projectId: ids.project,
          name: "Tower A",
          slug: "tower-a",
          description: "Premium residence tower for the first showroom demo.",
          address: "Jl. Luxury Demo No. 1, Jakarta Selatan",
          latitude: "-6.260000",
          longitude: "106.810000"
        }
      ]
    });

    await tx.unit.createMany({
      skipDuplicates: true,
      data: [
        {
          id: ids.unitA,
          tenantId: ids.tenant,
          projectId: ids.project,
          propertyId: ids.property,
          code: "A-2801",
          name: "Sky Signature Suite",
          status: "AVAILABLE",
          bedrooms: 3,
          bathrooms: "3.5",
          floor: 28,
          areaSqm: "238.50",
          priceAmount: "18500000000",
          currency: "IDR"
        },
        {
          id: ids.unitB,
          tenantId: ids.tenant,
          projectId: ids.project,
          propertyId: ids.property,
          code: "A-3102",
          name: "Private Gallery Residence",
          status: "RESERVED",
          bedrooms: 4,
          bathrooms: "4.0",
          floor: 31,
          areaSqm: "312.00",
          priceAmount: "26500000000",
          currency: "IDR"
        },
        {
          id: ids.unitC,
          tenantId: ids.tenant,
          projectId: ids.project,
          propertyId: ids.property,
          code: "PH-3901",
          name: "Penthouse Pavilion",
          status: "HIDDEN",
          bedrooms: 5,
          bathrooms: "5.5",
          floor: 39,
          areaSqm: "520.00",
          priceAmount: "52000000000",
          currency: "IDR"
        }
      ]
    });

    await tx.unitStatusHistory.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000000711",
          tenantId: ids.tenant,
          unitId: ids.unitA,
          toStatus: "AVAILABLE",
          changedByUserId: ids.adminUser,
          reason: "Initial seed status"
        },
        {
          id: "10000000-0000-4000-8000-000000000712",
          tenantId: ids.tenant,
          unitId: ids.unitB,
          toStatus: "RESERVED",
          changedByUserId: ids.adminUser,
          reason: "Initial seed status"
        }
      ]
    });

    await tx.unitPriceHistory.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000000721",
          tenantId: ids.tenant,
          unitId: ids.unitA,
          amount: "18500000000",
          currency: "IDR",
          changedByUserId: ids.adminUser,
          reason: "Initial seed price"
        },
        {
          id: "10000000-0000-4000-8000-000000000722",
          tenantId: ids.tenant,
          unitId: ids.unitB,
          amount: "26500000000",
          currency: "IDR",
          changedByUserId: ids.adminUser,
          reason: "Initial seed price"
        }
      ]
    });

    await tx.room.createMany({
      skipDuplicates: true,
      data: roomRows.map(([id, slug, name, unitId, displayOrder]) => ({
        id,
        tenantId: ids.tenant,
        projectId: ids.project,
        propertyId: ids.property,
        unitId,
        name,
        slug,
        roomType: slug,
        displayOrder
      }))
    });

    await tx.mediaAsset.createMany({
      skipDuplicates: true,
      data: mediaRows.map(([id, fileName, title, type]) => ({
        id,
        tenantId: ids.tenant,
        projectId: ids.project,
        type,
        provider: "LOCAL",
        storageKey: `demo/${fileName}`,
        url: `/demo/${fileName}`,
        mimeType: fileName.endsWith(".png") ? "image/png" : "image/jpeg",
        title,
        altText: `${title} placeholder asset`,
        metadata: { seed: true, visibility: "public" }
      }))
    });

    for (const [id] of mediaRows) {
      await tx.mediaAsset.updateMany({
        where: {
          id,
          tenantId: ids.tenant
        },
        data: {
          metadata: { seed: true, visibility: "public" }
        }
      });
    }

    await tx.mediaAssetVariant.createMany({
      skipDuplicates: true,
      data: mediaRows.slice(0, 3).map(([mediaAssetId, fileName, title], index) => ({
        id: `10000000-0000-4000-8000-00000000095${index + 1}`,
        tenantId: ids.tenant,
        mediaAssetId,
        name: "thumbnail",
        width: 640,
        height: 420,
        storageKey: `demo/thumbs/${fileName}`,
        url: `/demo/thumbs/${fileName}`,
        mimeType: "image/jpeg"
      }))
    });

    await tx.gallery.createMany({
      skipDuplicates: true,
      data: [
        {
          id: ids.gallery,
          tenantId: ids.tenant,
          projectId: ids.project,
          title: "Showroom Gallery",
          slug: "showroom-gallery",
          description: "Seed gallery for hotspot room panels."
        }
      ]
    });

    await tx.galleryItem.createMany({
      skipDuplicates: true,
      data: mediaRows.slice(0, 6).map(([mediaAssetId, , title], index) => ({
        id: `10000000-0000-4000-8000-00000000122${index + 1}`,
        tenantId: ids.tenant,
        galleryId: ids.gallery,
        mediaAssetId,
        title,
        sortOrder: index
      }))
    });

    await tx.sceneConfig.createMany({
      skipDuplicates: true,
      data: [
        {
          id: ids.scene,
          tenantId: ids.tenant,
          projectId: ids.project,
          name: "Blueprint Neon MVP",
          style: "blueprint_neon",
          status: "DRAFT",
          currentVersion: 1,
          config: {
            scene: {
              style: "blueprint_neon",
              camera: { defaultPath: "arrival-to-suite" },
              performanceBudget: { maxDrawCalls: 120, targetFps: 60 }
            },
            objects: [],
            hotspots: []
          }
        }
      ]
    });

    await tx.sceneConfigVersion.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000001111",
          tenantId: ids.tenant,
          sceneConfigId: ids.scene,
          versionNumber: 1,
          createdByUserId: ids.adminUser,
          snapshot: {
            version: 1,
            status: "draft",
            note: "Initial seed scene snapshot"
          }
        }
      ]
    });

    await tx.sceneHotspot.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000001301",
          tenantId: ids.tenant,
          projectId: ids.project,
          sceneConfigId: ids.scene,
          roomId: roomRows[1][0],
          unitId: ids.unitA,
          galleryId: ids.gallery,
          label: "Grand Living",
          kind: "room_gallery",
          position: { x: 2.4, y: 1.6, z: -4.2 },
          payload: { panel: "gallery" },
          sortOrder: 1
        },
        {
          id: "10000000-0000-4000-8000-000000001302",
          tenantId: ids.tenant,
          projectId: ids.project,
          sceneConfigId: ids.scene,
          roomId: roomRows[3][0],
          unitId: ids.unitA,
          galleryId: ids.gallery,
          label: "Primary Suite",
          kind: "unit_focus",
          position: { x: -1.1, y: 1.8, z: -2.8 },
          payload: { panel: "unit" },
          sortOrder: 2
        },
        {
          id: "10000000-0000-4000-8000-000000001303",
          tenantId: ids.tenant,
          projectId: ids.project,
          sceneConfigId: ids.scene,
          roomId: roomRows[5][0],
          unitId: ids.unitB,
          galleryId: ids.gallery,
          label: "Sky Balcony",
          kind: "view_focus",
          position: { x: 1.2, y: 2.1, z: -5.4 },
          payload: { panel: "view" },
          sortOrder: 3
        }
      ]
    });

    await tx.cameraPath.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000001311",
          tenantId: ids.tenant,
          projectId: ids.project,
          sceneConfigId: ids.scene,
          key: "arrival-to-suite",
          name: "Arrival to Suite",
          path: [
            { position: [0, 2.2, 8], target: [0, 1.2, 0] },
            { position: [3, 2.6, 3], target: [0, 1.4, -2] }
          ],
          durationMs: 4200,
          isDefault: true
        }
      ]
    });

    await tx.visitorSession.createMany({
      skipDuplicates: true,
      data: [
        {
          id: ids.visitorSession,
          tenantId: ids.tenant,
          projectId: ids.project,
          anonymousId: "demo-visitor-session",
          ipHash: "demo-ip-hash",
          userAgent: "Seed Bot",
          consentSnapshot: {
            analytics: true,
            aiProcessing: true,
            marketingWhatsapp: true
          }
        }
      ]
    });

    await tx.lead.createMany({
      skipDuplicates: true,
      data: [
        {
          id: ids.lead,
          tenantId: ids.tenant,
          projectId: ids.project,
          visitorSessionId: ids.visitorSession,
          name: "Bapak Demo Lead",
          email: "lead.demo@example.com",
          phone: "+6280000000000",
          message: "Tertarik melihat unit Sky Signature Suite.",
          status: "NEW",
          source: "showroom",
          assignedToTenantUserId: ids.salesTenantUser
        }
      ]
    });

    await tx.interactionEvent.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000001411",
          tenantId: ids.tenant,
          projectId: ids.project,
          visitorSessionId: ids.visitorSession,
          eventType: "SCENE_LOADED",
          payload: { sceneConfigId: ids.scene }
        },
        {
          id: "10000000-0000-4000-8000-000000001412",
          tenantId: ids.tenant,
          projectId: ids.project,
          visitorSessionId: ids.visitorSession,
          leadId: ids.lead,
          hotspotId: "10000000-0000-4000-8000-000000001301",
          roomId: roomRows[1][0],
          unitId: ids.unitA,
          eventType: "HOTSPOT_CLICKED",
          payload: { label: "Grand Living" }
        }
      ]
    });

    await tx.leadEvent.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000001511",
          tenantId: ids.tenant,
          leadId: ids.lead,
          eventType: "CREATED",
          payload: { source: "showroom" }
        },
        {
          id: "10000000-0000-4000-8000-000000001512",
          tenantId: ids.tenant,
          leadId: ids.lead,
          eventType: "INTEREST_ADDED",
          payload: { unitId: ids.unitA }
        }
      ]
    });

    await tx.leadInterest.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000001601",
          tenantId: ids.tenant,
          leadId: ids.lead,
          unitId: ids.unitA,
          roomId: roomRows[1][0],
          source: "hotspot",
          intensity: 4
        }
      ]
    });

    await tx.leadStatusHistory.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000001611",
          tenantId: ids.tenant,
          leadId: ids.lead,
          toStatus: "NEW",
          changedByUserId: ids.salesUser,
          reason: "Initial lead creation"
        }
      ]
    });

    await tx.consentRecord.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000001702",
          tenantId: ids.tenant,
          visitorSessionId: ids.visitorSession,
          leadId: ids.lead,
          consentType: "ANALYTICS",
          granted: true,
          source: "seed"
        },
        {
          id: ids.marketingConsent,
          tenantId: ids.tenant,
          visitorSessionId: ids.visitorSession,
          leadId: ids.lead,
          consentType: "MARKETING_WHATSAPP",
          granted: true,
          source: "seed"
        },
        {
          id: "10000000-0000-4000-8000-000000001703",
          tenantId: ids.tenant,
          visitorSessionId: ids.visitorSession,
          leadId: ids.lead,
          consentType: "AI_PROCESSING",
          granted: true,
          source: "seed"
        }
      ]
    });

    await tx.aIJob.createMany({
      skipDuplicates: true,
      data: [
        {
          id: ids.leadSummaryJob,
          tenantId: ids.tenant,
          projectId: ids.project,
          leadId: ids.lead,
          jobType: "LEAD_SUMMARY",
          status: "QUEUED",
          provider: "dummy",
          input: { leadId: ids.lead },
          attempts: 0
        }
      ]
    });

    await tx.messageTemplate.createMany({
      skipDuplicates: true,
      data: [
        {
          id: ids.messageTemplateIntro,
          tenantId: ids.tenant,
          projectId: ids.project,
          key: "whatsapp_intro",
          name: "WhatsApp Intro",
          channel: "WHATSAPP",
          locale: "id-ID",
          body: "Halo {{name}}, terima kasih sudah melihat {{projectName}}."
        },
        {
          id: ids.messageTemplateVisit,
          tenantId: ids.tenant,
          projectId: ids.project,
          key: "visit_schedule",
          name: "Schedule Visit",
          channel: "WHATSAPP",
          locale: "id-ID",
          body: "Kami dapat bantu jadwalkan private viewing untuk {{unitName}}."
        },
        {
          id: ids.messageTemplateBrochure,
          tenantId: ids.tenant,
          projectId: ids.project,
          key: "brochure_followup",
          name: "Brochure Follow-up",
          channel: "WHATSAPP",
          locale: "id-ID",
          body: "Berikut ringkasan unit dan galeri yang paling menarik untuk Anda."
        }
      ]
    });

    await tx.outboundMessage.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000002001",
          tenantId: ids.tenant,
          projectId: ids.project,
          leadId: ids.lead,
          templateId: ids.messageTemplateIntro,
          consentRecordId: ids.marketingConsent,
          channel: "WHATSAPP",
          status: "QUEUED",
          recipient: "+6280000000000",
          body: "Halo Bapak Demo Lead, terima kasih sudah melihat Gpa The Luxury Residences.",
          payload: { adapter: "dummy" },
          provider: "dummy"
        }
      ]
    });

    await tx.auditLog.createMany({
      skipDuplicates: true,
      data: [
        {
          id: "10000000-0000-4000-8000-000000002101",
          tenantId: ids.tenant,
          projectId: ids.project,
          actorUserId: ids.adminUser,
          action: "CREATE",
          entityType: "Project",
          entityId: ids.project,
          after: { slug: "gpa-the-luxury-residences" },
          metadata: { seed: true }
        },
        {
          id: "10000000-0000-4000-8000-000000002102",
          tenantId: ids.tenant,
          projectId: ids.project,
          actorUserId: ids.adminUser,
          action: "CREATE",
          entityType: "SceneConfig",
          entityId: ids.scene,
          after: { version: 1, style: "blueprint_neon" },
          metadata: { seed: true }
        }
      ]
    });
  });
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
