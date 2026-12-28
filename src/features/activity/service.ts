import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { plantInstant } from "@/lib/time";
import { directoryScope, permits, requireAccess } from "../auth/server/policy";
import { sessionOwner, transaction } from "../auth/server/repository";
import { digestToken } from "../auth/server/session";
import { filters, type Area } from "./schemas";
const size = 30;
const starts = (...names: string[]) => ({
  OR: names.map((n) => ({ action: { startsWith: n } })),
});
const within: Record<Area, Prisma.AuditEventWhereInput> = {
  cases: { complaintId: { not: null } },
  people: starts("employee.", "administrator.", "developer."),
  signins: starts("session."),
  records: {
    complaintId: null,
    ...starts("customer.", "dealer.", "unit.", "model."),
  },
  setup: starts(
    "plant.",
    "zone.",
    "state.",
    "mail.",
    "push.",
    "release.",
    "report.",
    "system.",
  ),
};
const name = { select: { name: true, code: true } };
// IT sees everything. A Plant Admin sees what belongs to their plants.
export function activity(token: string, input: unknown) {
  return transaction(async (tx) => {
    const digest = digestToken(token);
    const actor = digest ? await sessionOwner(digest, tx) : null;
    // A developer sees what happened and when, but not to which customer.
    const developer = permits(actor, "system.read");
    const scope = developer
      ? { global: true, ids: [] }
      : directoryScope(actor, "complaints.read");
    requireAccess(scope);
    const f = filters.parse(input);
    const match = { contains: f.q, mode: "insensitive" as const };
    const where: Prisma.AuditEventWhereInput = {
      ...(!scope.global && { plantId: { in: scope.ids } }),
      occurredAt: {
        ...(f.from && { gte: plantInstant(f.from) }),
        ...(f.to && {
          lt: new Date(plantInstant(f.to).getTime() + 86_400_000),
        }),
      },
      AND: [
        f.area ? within[f.area] : {},
        f.q
          ? {
              OR: [
                { actor: { displayName: match } },
                { subject: { displayName: match } },
                { complaint: { reference: match } },
                ...(developer ? [] : [{ customer: { name: match } }]),
                { dealer: { name: match } },
                { unit: { serialCanonical: match } },
              ],
            }
          : {},
      ],
    };
    const rows = await tx.auditEvent.findMany({
      where,
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      skip: (f.page - 1) * size,
      take: size + 1,
      select: {
        id: true,
        action: true,
        occurredAt: true,
        actor: { select: { displayName: true } },
        subject: { select: { id: true, displayName: true } },
        complaint: {
          select: { id: true, reference: true, customerName: true },
        },
        customer: name,
        dealer: name,
        productModel: name,
        zone: name,
        state: name,
        plant: name,
        unit: { select: { serialCanonical: true } },
      },
    });
    return {
      global: scope.global,
      f,
      more: rows.length > size,
      developer,
      rows: rows.slice(0, size).map((r) =>
        developer
          ? {
              ...r,
              customer: r.customer && {
                name: "Customer",
                code: r.customer.code,
              },
              complaint: r.complaint && { ...r.complaint, customerName: "" },
            }
          : r,
      ),
    };
  });
}
export type Activity = Awaited<ReturnType<typeof activity>>;
