import "server-only";
import type { PrismaClient } from "../../../generated/prisma/client.ts";
import type { Job } from "./repository.ts";
export async function assignmentMessage(db: PrismaClient, job: Job) {
  const row = await db.assignment.findFirst({
    where: {
      id: job.eventId,
      engineerId: job.recipientId,
      endedAt: null,
      complaint: { plantId: job.plantId, status: { notIn: ["NEW", "CLOSED"] } },
    },
    select: { complaint: { select: { id: true, reference: true } } },
  });
  return row?.complaint ?? null;
}
