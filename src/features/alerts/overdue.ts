import "server-only";
import type { Prisma } from "../../generated/prisma/client.ts";
import type { Identity } from "../auth/identity.ts";
import { directoryScope, engineerPlants } from "../auth/server/policy.ts";
import { announce } from "../notifications/server/notices.ts";
import { day, thresholds } from "../sla/clock.ts";
const withEngineer = [
  "ASSIGNED",
  "VISIT_SCHEDULED",
  "FOLLOW_UP",
  "CUSTOMER_UNAVAILABLE",
  "RTP_RECOMMENDED",
];
// A case becomes overdue by itself, so it is noticed when its people next look, or when the push
// worker looks for them.
export async function overdue(tx: Prisma.TransactionClient, actor: Identity) {
  const scope = directoryScope(actor, "complaints.read");
  if (scope?.global) return;
  const now = Date.now();
  const before = (band: keyof typeof thresholds) =>
    new Date(now - thresholds[band].start * day);
  for (const [eventType, registeredAt] of [
    ["SLA_OVERDUE", { lte: before("Red"), gt: before("Critical Red") }],
    ["SLA_CRITICAL", { lte: before("Critical Red") }],
  ] as const) {
    const rows = await tx.complaint.findMany({
      where: {
        registeredAt,
        status: { not: "CLOSED" },
        notices: { none: { userId: actor.id, eventType } },
        OR: [
          { plantId: { in: scope?.ids ?? [] } },
          {
            plantId: { in: engineerPlants(actor) },
            status: { in: withEngineer },
            assignments: { some: { engineerId: actor.id, endedAt: null } },
          },
        ],
      },
      orderBy: { registeredAt: "asc" },
      select: { id: true },
      take: 50,
    });
    for (const { id } of rows)
      await announce(tx, { complaintId: id, eventId: id, eventType }, [
        actor.id,
      ]);
  }
}
