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
    customerId: string;
    registeredAt: Date;
  },
) {
  if (!row.unitId) return [];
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
      details: true,
      assignments: {
        select: {
          visits: {
            where: { kind: "report" },
            select: {
              version: true,
              actualDate: true,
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
    issue: (c.details as Record<string, string>).issue,
    visits: c.assignments
      .flatMap((a) => a.visits)
      .sort((a, b) => b.version - a.version),
  }));
}
