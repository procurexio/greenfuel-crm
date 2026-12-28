import "server-only";
import { z } from "zod";
import { transaction } from "../auth/server/repository";
import { caseHref, caseSelect, caseWhere, desks } from "../cases/access";
import { person } from "../cases/service";
import { policy } from "../notifications/server/registry";
import { day } from "../sla/clock";
import { overdue } from "./overdue";
import type { Alerts } from "./schemas";
const size = 10;
export function alerts(token: string, input?: unknown) {
  const page = z.coerce.number().int().min(1).max(100).catch(1).parse(input);
  return transaction(async (tx): Promise<Alerts> => {
    const actor = await person(tx, token);
    if (page === 1) await overdue(tx, actor);
    const where = {
      userId: actor.id,
      createdAt: { gt: new Date(Date.now() - 30 * day) },
      // Someone who lost access to a case stops hearing about it.
      complaint: caseWhere(actor),
    };
    const rows = await tx.notice.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * size,
      take: size + 1,
      select: {
        id: true,
        eventType: true,
        createdAt: true,
        readAt: true,
        complaint: { select: caseSelect },
      },
    });
    return {
      page,
      more: rows.length > size,
      unread: await tx.notice.count({ where: { ...where, readAt: null } }),
      items: rows.slice(0, size).map(({ complaint: c, ...n }) => ({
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
  });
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
