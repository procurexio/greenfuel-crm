import "server-only";
import { z } from "zod";
import type { Identity } from "../auth/identity";
import { directoryScope, engineerPlants } from "../auth/server/policy";
import { transaction, type Transaction } from "../auth/server/repository";
import { caseHref, caseSelect, caseWhere, desks } from "../cases/access";
import { person } from "../cases/service";
import { announce } from "../notifications/server/notices";
import { policy } from "../notifications/server/registry";
import { day, thresholds } from "../sla/clock";
import type { Alert } from "./schemas";
const withEngineer = [
  "ASSIGNED",
  "VISIT_SCHEDULED",
  "FOLLOW_UP",
  "CUSTOMER_UNAVAILABLE",
  "RTP_RECOMMENDED",
];
// A case becomes overdue by itself, so it is noticed when its people next look.
async function overdue(tx: Transaction, actor: Identity) {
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
export function alerts(token: string) {
  return transaction(
    async (tx): Promise<{ unread: number; items: Alert[] }> => {
      const actor = await person(tx, token);
      await overdue(tx, actor);
      const where = {
        userId: actor.id,
        createdAt: { gt: new Date(Date.now() - 30 * day) },
        // Someone who lost access to a case stops hearing about it.
        complaint: caseWhere(actor),
      };
      const rows = await tx.notice.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 20,
        select: {
          id: true,
          eventType: true,
          createdAt: true,
          readAt: true,
          complaint: { select: caseSelect },
        },
      });
      return {
        unread: await tx.notice.count({ where: { ...where, readAt: null } }),
        items: rows.map(({ complaint: c, ...n }) => ({
          id: n.id,
          title:
            n.eventType === "rtp.approve" && desks(actor, c)[0] === "Team"
              ? "Product to bring in"
              : n.eventType === "note"
                ? "New note"
                : (policy(n.eventType)?.title ?? "Case updated"),
          urgent: n.eventType.startsWith("SLA_"),
          customer: c.customerName,
          reference: c.reference,
          href: caseHref(actor, c),
          at: n.createdAt.toISOString(),
          read: !!n.readAt,
        })),
      };
    },
  );
}
export function markRead(token: string, input: unknown) {
  const { id } = z.object({ id: z.uuid().optional() }).parse(input);
  return transaction(async (tx) => {
    const actor = await person(tx, token);
    await tx.notice.updateMany({
      where: { userId: actor.id, readAt: null, id },
      data: { readAt: new Date() },
    });
  });
}
