import "server-only";
import { z } from "zod";
import type { Prisma } from "../../../generated/prisma/client.ts";
import { address } from "../../../lib/server/email/config.ts";
export async function eligibleEmail(
  tx: Prisma.TransactionClient,
  userId: string,
  plantId: string,
) {
  const user = await tx.appUser.findFirst({
    where: {
      id: userId,
      active: true,
      memberships: {
        some: {
          role: "FIELD_ENGINEER",
          plantId,
          endedAt: null,
          plant: { active: true },
        },
      },
    },
    select: { email: true },
  });
  return address.safeParse(user?.email).data ?? null;
}
// Internal only. The future authorized assignment service must supply the persisted event.
export async function enqueueAssignment(
  tx: Prisma.TransactionClient,
  event: { id: string; engineerId: string; plantId: string },
) {
  const {
    id: eventId,
    engineerId: recipientId,
    plantId,
  } = z
    .object({ id: z.uuid(), engineerId: z.uuid(), plantId: z.uuid() })
    .parse(event);
  const emailSnapshot = await eligibleEmail(tx, recipientId, plantId);
  return tx.emailDelivery.createMany({
    skipDuplicates: true,
    data: [
      {
        eventType: "ENGINEER_ASSIGNED",
        eventId,
        recipientId,
        plantId,
        emailSnapshot,
        ...(!emailSnapshot && { status: "SKIPPED", lastError: "UNAVAILABLE" }),
      },
    ],
  });
}
