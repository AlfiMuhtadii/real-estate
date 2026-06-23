import { MessageChannel } from "@prisma/client";

export type DummyOutboundMessageInput = {
  id: string;
  channel: MessageChannel;
  recipient: string;
  body: string;
};

export type DummyOutboundMessageResult = {
  provider: "dummy";
  providerMessageId: string;
  dryRun: true;
};

export async function sendDummyOutboundMessage(
  message: DummyOutboundMessageInput,
): Promise<DummyOutboundMessageResult> {
  return {
    provider: "dummy",
    providerMessageId: `dummy-${message.channel.toLowerCase()}-${message.id}`,
    dryRun: true,
  };
}
