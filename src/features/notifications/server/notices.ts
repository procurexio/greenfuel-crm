import "server-only";
import type { Prisma } from "../../../generated/prisma/client.ts";
// The bell shows every event, whether or not its email is switched on.
export async function announce(
  tx: Prisma.TransactionClient,
  event: { complaintId: string; eventId: string; eventType: string },
  users: string[],
  actorId?: string | null,
) {
  const others = [...new Set(users)].filter((id) => id !== actorId);
  if (others.length)
    await tx.notice.createMany({
      skipDuplicates: true,
      data: others.map((userId) => ({ ...event, userId })),
    });
}
