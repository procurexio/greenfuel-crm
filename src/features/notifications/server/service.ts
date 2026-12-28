import { announce } from "./notices.ts";
import { enabled } from "./routing.ts";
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
// Called inside the assignment transaction with the persisted event ID.
export async function enqueueAssignment(
  tx: Prisma.TransactionClient,
  event: {
    id: string;
    engineerId: string;
    plantId: string;
    complaintId?: string;
  },
) {
  const {
    id: eventId,
    engineerId: recipientId,
    plantId,
  } = z
    .object({ id: z.uuid(), engineerId: z.uuid(), plantId: z.uuid() })
    .parse(event);
  if (event.complaintId)
    await announce(
      tx,
      {
        complaintId: event.complaintId,
        eventId,
        eventType: "ENGINEER_ASSIGNED",
      },
      [recipientId],
    );
  const on = await enabled(tx, "ENGINEER_ASSIGNED");
  const emailSnapshot = await eligibleEmail(tx, recipientId, plantId);
  return tx.emailDelivery.createMany({
    skipDuplicates: true,
    data: [
      {
        eventType: "ENGINEER_ASSIGNED",
        complaintId: event.complaintId,
        eventId,
        recipientId,
        plantId,
        emailSnapshot,
        ...((!on || !emailSnapshot) && {
          status: "SKIPPED",
          lastError: "UNAVAILABLE",
        }),
      },
    ],
  });
}
