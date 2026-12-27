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
    select: {
      assignedAt: true,
      dispatcher: { select: { displayName: true } },
      engineer: { select: { displayName: true } },
      complaint: {
        select: {
          id: true,
          reference: true,
          reportedModel: true,
          reportedSerial: true,
          details: true,
          original: true,
        },
      },
    },
  });
  if (!row) return null;
  const c = row.complaint;
  const { issue, city } = c.details as Record<string, string>;
  const { state } = c.original as Record<string, string>;
  const brief = (value: string) =>
    value
      .replace(/\S+@\S+|\+?\d[\d(). -]{6,}\d/g, "[private]")
      .replace(/[\r\n]+/g, " ")
      .slice(0, 120);
  return {
    id: c.id,
    reference: c.reference,
    model: brief(c.reportedModel),
    serial: c.reportedSerial ? "…" + c.reportedSerial.slice(-4) : "",
    issue: brief(issue),
    location: [city, state].filter(Boolean).map(brief).join(", "),
    engineer: row.engineer.displayName,
    admin: row.dispatcher.displayName,
    date: row.assignedAt.toISOString(),
  };
}
