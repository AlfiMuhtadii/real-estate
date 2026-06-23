import { ConsentType, MessageChannel, MessageStatus, Prisma } from "@prisma/client";
import { prisma, type PrismaClientLike } from "@/lib/db/prisma";
import { sendDummyOutboundMessage } from "@/server/integrations/dummy-whatsapp";
import { WORKER_MAX_ATTEMPTS, WORKER_PROVIDER, WorkerProcessingError } from "@/server/jobs/types";

async function hasMarketingConsentForMessage(
  tx: Prisma.TransactionClient,
  message: {
    tenantId: string;
    leadId: string | null;
    consentRecordId: string | null;
    channel: MessageChannel;
  },
) {
  if (message.channel !== MessageChannel.WHATSAPP) {
    return true;
  }

  if (message.consentRecordId) {
    const consent = await tx.consentRecord.findFirst({
      where: {
        id: message.consentRecordId,
        tenantId: message.tenantId,
        consentType: ConsentType.MARKETING_WHATSAPP,
        granted: true,
        revokedAt: null,
      },
      select: { id: true },
    });

    return Boolean(consent);
  }

  if (!message.leadId) {
    return false;
  }

  const consent = await tx.consentRecord.findFirst({
    where: {
      tenantId: message.tenantId,
      leadId: message.leadId,
      consentType: ConsentType.MARKETING_WHATSAPP,
      granted: true,
      revokedAt: null,
    },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  return Boolean(consent);
}

async function markMessageFailure(
  tx: Prisma.TransactionClient,
  outboundMessageId: string,
  error: unknown,
  attempts: number,
) {
  const workerError =
    error instanceof WorkerProcessingError
      ? error
      : new WorkerProcessingError("OUTBOUND_WORKER_ERROR", "Unexpected outbound worker error.", true);
  const nextStatus =
    workerError.code === "OUTBOUND_CONSENT_MISSING"
      ? MessageStatus.CANCELLED
      : workerError.retryable && attempts < WORKER_MAX_ATTEMPTS
        ? MessageStatus.QUEUED
        : MessageStatus.FAILED;

  return tx.outboundMessage.update({
    where: { id: outboundMessageId },
    data: {
      status: nextStatus,
      errorMessage: workerError.message,
      failedAt: nextStatus === MessageStatus.FAILED ? new Date() : null,
    },
    select: { id: true, status: true, errorMessage: true },
  });
}

export async function processOutboundMessage(outboundMessageId: string, client: PrismaClientLike = prisma) {
  return client.$transaction(async (tx) => {
    const message = await tx.outboundMessage.findFirst({
      where: {
        id: outboundMessageId,
        provider: WORKER_PROVIDER,
      },
      select: {
        id: true,
        tenantId: true,
        projectId: true,
        leadId: true,
        consentRecordId: true,
        channel: true,
        status: true,
        recipient: true,
        body: true,
        payload: true,
        errorMessage: true,
      },
    });

    if (!message) {
      throw new WorkerProcessingError("OUTBOUND_MESSAGE_NOT_FOUND", "Outbound message was not found.", false);
    }

    if (message.status === MessageStatus.SENT || message.status === MessageStatus.DELIVERED) {
      return message;
    }

    if (message.status !== MessageStatus.QUEUED) {
      throw new WorkerProcessingError("OUTBOUND_MESSAGE_NOT_QUEUED", "Outbound message is not queued.", false);
    }

    const attempts =
      typeof message.payload === "object" &&
      message.payload !== null &&
      "attempts" in message.payload &&
      typeof (message.payload as { attempts?: unknown }).attempts === "number"
        ? (message.payload as { attempts: number }).attempts + 1
        : 1;

    try {
      if (!(await hasMarketingConsentForMessage(tx, message))) {
        throw new WorkerProcessingError("OUTBOUND_CONSENT_MISSING", "Marketing WhatsApp consent is missing.", false);
      }

      const result = await sendDummyOutboundMessage({
        id: message.id,
        channel: message.channel,
        recipient: message.recipient,
        body: message.body,
      });

      return tx.outboundMessage.update({
        where: { id: message.id },
        data: {
          status: MessageStatus.SENT,
          providerMessageId: result.providerMessageId,
          sentAt: new Date(),
          errorMessage: null,
          payload: {
            ...(typeof message.payload === "object" && message.payload !== null ? message.payload : {}),
            attempts,
            dryRun: result.dryRun,
            worker: "dummy_outbound_message_worker",
          },
        },
        select: {
          id: true,
          status: true,
          providerMessageId: true,
          payload: true,
        },
      });
    } catch (error) {
      return markMessageFailure(tx, message.id, error, attempts);
    }
  });
}

export async function processQueuedOutboundMessages(limit = 10, client: PrismaClientLike = prisma) {
  const messages = await client.outboundMessage.findMany({
    where: {
      provider: WORKER_PROVIDER,
      status: MessageStatus.QUEUED,
    },
    orderBy: { queuedAt: "asc" },
    take: limit,
    select: { id: true },
  });
  const results = [];

  for (const message of messages) {
    results.push(await processOutboundMessage(message.id, client));
  }

  return results;
}
