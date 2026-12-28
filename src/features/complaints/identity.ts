import { serial } from "../product-units/schemas";
// Shared rule for deciding whether the physical product is confirmed as the linked unit.
export type Observation = {
  version: number;
  verification: string | null;
  serial: string | null;
};
export type SerialDecision = { kind: string; version: number };
export function openObservations(
  unit: string | null,
  seen: Observation[],
  decisions: SerialDecision[],
) {
  const same = (o: Observation) =>
    !!unit && !!o.serial && serial.safeParse(o.serial).data === unit;
  const settled = Math.max(
    0,
    ...decisions
      .filter((d) => d.kind.startsWith("serial."))
      .map((d) => d.version),
  );
  return seen.filter(
    (o) =>
      !!o.verification &&
      o.verification !== "Matched" &&
      o.version > settled &&
      !same(o) &&
      // An unreadable plate is answered by any later reading of the linked serial.
      !(!o.serial && seen.some((n) => n.version > o.version && same(n))),
  );
}
export function verified(
  unit: string | null,
  seen: Observation[],
  decisions: SerialDecision[],
) {
  return !!unit && !openObservations(unit, seen, decisions).length;
}
// Stages where the unit can still be identified or corrected, before BRC accepts the product.
export const identityStates = [
  "ASSIGNED",
  "VISIT_SCHEDULED",
  "CUSTOMER_UNAVAILABLE",
  "FOLLOW_UP",
  "RESOLVED_SITE",
  "RTP_RECOMMENDED",
  "RTP_PENDING",
  "RTP_APPROVED",
  "PICKUP_PENDING",
  "DROP_OFF_PENDING",
  "PICKED_UP",
  "RECEIVED",
];
// The product is still with the customer, so the request can be withdrawn.
export const cancellable = [
  "NEW",
  "ASSIGNED",
  "VISIT_SCHEDULED",
  "CUSTOMER_UNAVAILABLE",
  "FOLLOW_UP",
  "RTP_RECOMMENDED",
  "RTP_APPROVED",
  "PICKUP_PENDING",
  "DROP_OFF_PENDING",
];
