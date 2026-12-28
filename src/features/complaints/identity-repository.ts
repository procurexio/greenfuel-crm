import "server-only";
import type { Transaction } from "../auth/server/repository";
import { openObservations, verified, type Observation } from "./identity";
// Loads every serial observation for the given complaints in one query.
export async function identities(tx: Transaction, ids: string[]) {
  if (!ids.length) return new Map<string, Identified>();
  const rows = await tx.complaint.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      unit: { select: { serialCanonical: true } },
      decisions: { select: { kind: true, version: true } },
      assignments: {
        select: {
          visits: {
            where: { kind: "report" },
            select: { version: true, verification: true, observedSerial: true },
          },
        },
      },
      requests: {
        where: { status: "APPROVED" },
        select: {
          movements: {
            where: { kind: "gate" },
            select: { version: true, verification: true, serial: true },
          },
        },
      },
    },
  });
  return new Map(
    rows.map((c) => {
      const seen: Observation[] = [
        ...c.assignments.flatMap((a) =>
          a.visits.map((v) => ({ ...v, serial: v.observedSerial })),
        ),
        ...c.requests.flatMap((r) => r.movements),
      ].sort((a, b) => a.version - b.version);
      const unit = c.unit?.serialCanonical ?? null;
      return [
        c.id,
        {
          unit,
          seen,
          verified: verified(unit, seen, c.decisions),
          open: openObservations(unit, seen, c.decisions),
          // The most recent serial somebody actually read from the product.
          observed: seen.findLast((o) => o.serial)?.serial ?? null,
        },
      ];
    }),
  );
}
export type Identified = {
  unit: string | null;
  seen: Observation[];
  verified: boolean;
  open: Observation[];
  observed: string | null;
};
