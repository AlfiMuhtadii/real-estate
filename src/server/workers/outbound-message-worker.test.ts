import { ConsentType, MessageChannel, MessageStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { processOutboundMessage } from "@/server/workers/outbound-message-worker";
import type { PrismaClientLike } from "@/lib/db/prisma";

const tenantId = "tenant_1";
const outboundMessageId = "10000000-0000-4000-8000-000000002001";
const leadId = "10000000-0000-4000-8000-000000000901";

describe("outbound message worker", () => {
  it("marks queued WhatsApp messages as dummy sent only after consent passes", async () => {
    const operations: string[] = [];
    const tx = {
      outboundMessage: {
        findFirst: async () => {
          operations.push("outboundMessage.findFirst");
          return {
            id: outboundMessageId,
            tenantId,
            projectId: "project_1",
            leadId,
            consentRecordId: "consent_1",
            channel: MessageChannel.WHATSAPP,
            status: MessageStatus.QUEUED,
            recipient: "+6280000000000",
            body: "Hello",
            payload: { adapter: "dummy" },
            errorMessage: null,
          };
        },
        update: async (args: { data: Record<string, unknown> }) => {
          operations.push("outboundMessage.update");
          expect(args.data).toEqual(
            expect.objectContaining({
              status: MessageStatus.SENT,
              providerMessageId: `dummy-whatsapp-${outboundMessageId}`,
              errorMessage: null,
              payload: expect.objectContaining({
                dryRun: true,
                worker: "dummy_outbound_message_worker",
              }),
            }),
          );
          return {
            id: outboundMessageId,
            status: args.data.status,
            providerMessageId: args.data.providerMessageId,
            payload: args.data.payload,
          };
        },
      },
      consentRecord: {
        findFirst: async (args: unknown) => {
          operations.push("consentRecord.findFirst");
          expect(args).toEqual(
            expect.objectContaining({
              where: expect.objectContaining({
                tenantId,
                consentType: ConsentType.MARKETING_WHATSAPP,
                granted: true,
              }),
            }),
          );
          return { id: "consent_1" };
        },
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const result = await processOutboundMessage(outboundMessageId, client);

    expect(result.status).toBe(MessageStatus.SENT);
    expect(operations).toEqual(["outboundMessage.findFirst", "consentRecord.findFirst", "outboundMessage.update"]);
  });

  it("cancels queued WhatsApp messages when consent is missing", async () => {
    const tx = {
      outboundMessage: {
        findFirst: async () => ({
          id: outboundMessageId,
          tenantId,
          projectId: "project_1",
          leadId,
          consentRecordId: null,
          channel: MessageChannel.WHATSAPP,
          status: MessageStatus.QUEUED,
          recipient: "+6280000000000",
          body: "Hello",
          payload: null,
          errorMessage: null,
        }),
        update: async (args: { data: Record<string, unknown> }) => ({
          id: outboundMessageId,
          status: args.data.status,
          errorMessage: args.data.errorMessage,
        }),
      },
      consentRecord: {
        findFirst: async () => null,
      },
    };
    const client = {
      $transaction: async <T>(callback: (transaction: typeof tx) => Promise<T>) => callback(tx),
    } as unknown as PrismaClientLike;

    const result = await processOutboundMessage(outboundMessageId, client);

    expect(result).toEqual(
      expect.objectContaining({
        status: MessageStatus.CANCELLED,
        errorMessage: "Marketing WhatsApp consent is missing.",
      }),
    );
  });
});
