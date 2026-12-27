import "server-only";
import type { Transaction } from "../auth/server/repository";
import { serial } from "../product-units/schemas";
export async function visitHistory(tx: Transaction, complaintId: string) {
  return tx.fieldVisit.findMany({
    where: { assignment: { complaintId } },
    orderBy: { version: "desc" },
    include: {
      assignment: { select: { engineer: { select: { displayName: true } } } },
    },
  });
}
export type Timeline = Awaited<ReturnType<typeof visitHistory>>;
export async function adminVisits(
  tx: Transaction,
  row: { id: string; plantId: string },
) {
  const history = await visitHistory(tx, row.id);
  const keys = history.flatMap((h) =>
    h.observedSerial ? [serial.parse(h.observedSerial)] : [],
  );
  const units = keys.length
    ? await tx.productUnit.findMany({
        where: { plantId: row.plantId, serialCanonical: { in: keys } },
        select: { serialCanonical: true },
      })
    : [];
  return history.map((h) => ({
    ...h,
    registry: h.observedSerial
      ? units.some((u) => u.serialCanonical === serial.parse(h.observedSerial!))
        ? "Registered in this plant"
        : "No registration found in this plant"
      : null,
  }));
}
export async function productHistory(
  tx: Transaction,
  row: {
    id: string;
    unitId: string | null;
    plantId: string;
    customerId: string | null;
    registeredAt: Date;
  },
) {
  if (!row.unitId || !row.customerId) return [];
  const cases = await tx.complaint.findMany({
    where: {
      unitId: row.unitId,
      plantId: row.plantId,
      customerId: row.customerId,
      registeredAt: { lt: row.registeredAt },
    },
    orderBy: { registeredAt: "desc" },
    select: {
      reference: true,
      previous: { select: { reference: true, unitId: true } },
      closures: {
        orderBy: { version: "asc" },
        select: { recordedAt: true, reopened: true },
      },
      requests: {
        orderBy: { requestedAt: "asc" },
        select: {
          status: true,
          challan: {
            select: {
              number: true,
              plantName: true,
              plan: {
                select: {
                  courier: true,
                  tracking: true,
                  dispatch: {
                    select: {
                      dispatchedAt: true,
                      delivery: { select: { delivered: true } },
                    },
                  },
                },
              },
            },
          },
          movements: {
            orderBy: { version: "asc" },
            select: {
              reference: true,
              kind: true,
              repairs: {
                orderBy: { version: "asc" },
                select: {
                  actual: true,
                  kind: true,
                  quantity: true,
                  details: true,
                },
              },
            },
          },
        },
      },
      details: true,
      assignments: {
        select: {
          visits: {
            where: { kind: "report" },
            select: {
              version: true,
              actualDate: true,
              observedSerial: true,
              verification: true,
              problem: true,
              findings: true,
              repair: true,
              resolution: true,
              outcome: true,
              remarks: true,
            },
          },
        },
      },
    },
  });
  return cases.map((c) => ({
    reference: c.reference,
    previous: c.previous?.unitId === row.unitId ? c.previous.reference : null,
    closures: c.closures,
    returns: c.requests.map((r) => ({
      status: r.status,
      challan: r.challan,
      references: r.movements.flatMap((m) =>
        m.reference ? [m.reference] : [],
      ),
      repairs: r.movements.flatMap((m) =>
        m.repairs.map((e) => {
          const d = e.details as Record<string, string>;
          return {
            date: e.actual,
            kind: e.kind,
            summary: [
              d.fault,
              d.findings,
              d.work,
              d.components,
              d.changes,
              d.part,
              e.quantity?.toString(),
              d.unit,
              d.removed,
              d.result,
              d.reason,
            ]
              .filter(Boolean)
              .join(" · "),
          };
        }),
      ),
    })),
    issue: (c.details as Record<string, string>).issue,
    visits: c.assignments
      .flatMap((a) => a.visits)
      .sort((a, b) => b.version - a.version),
  }));
}
