import type { AuditAction, Prisma } from "@prisma/client";

export type CreateAuditLogInput = {
  tenantId: string;
  projectId?: string | null;
  actorUserId?: string | null;
  action: AuditAction;
  entityType: string;
  entityId: string;
  before?: Prisma.InputJsonValue | null;
  after?: Prisma.InputJsonValue | null;
  requestId: string;
  metadata?: Prisma.InputJsonObject;
};

export async function createAuditLog(tx: Prisma.TransactionClient, input: CreateAuditLogInput) {
  const data: Prisma.AuditLogUncheckedCreateInput = {
    tenantId: input.tenantId,
    projectId: input.projectId ?? null,
    actorUserId: input.actorUserId ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId,
    metadata: {
      requestId: input.requestId,
      ...(input.metadata ?? {}),
    },
  };

  if (input.before !== undefined && input.before !== null) {
    data.before = input.before;
  }

  if (input.after !== undefined && input.after !== null) {
    data.after = input.after;
  }

  return tx.auditLog.create({
    data,
  });
}

export function toAuditJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
