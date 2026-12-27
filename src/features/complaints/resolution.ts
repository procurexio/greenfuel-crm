import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { pending } from "../field-visits/schemas";
import { latestPass } from "../dispatch/schemas";
export const evidence = {
  closures: {
    orderBy: { version: "desc" },
    include: { actor: { select: { displayName: true } } },
  },
  assignments: {
    select: {
      endedAt: true,
      engineer: { select: { displayName: true } },
      visits: {
        where: { kind: "report" },
        select: {
          version: true,
          verification: true,
          observedSerial: true,
          outcome: true,
          findings: true,
          resolution: true,
          actualDate: true,
        },
      },
    },
  },
  requests: {
    where: { status: { in: ["APPROVED", "PENDING"] } },
    select: {
      id: true,
      status: true,
      challan: {
        select: {
          unitId: true,
          qcId: true,
          plan: { select: { dispatch: { select: { delivery: true } } } },
        },
      },
      movements: {
        select: {
          kind: true,
          verification: true,
          repairs: {
            orderBy: { version: "desc" },
            take: 3,
            select: { id: true, kind: true, completionId: true },
          },
        },
      },
    },
  },
} as const satisfies Prisma.ComplaintInclude;
type Case = Prisma.ComplaintGetPayload<{ include: typeof evidence }>;
export function resolution(
  c: Pick<
    Case,
    "status" | "unitId" | "identification" | "assignments" | "requests"
  >,
) {
  const visits = c.assignments
    .flatMap((a) => a.visits)
    .sort((a, b) => b.version - a.version);
  if (
    !c.unitId ||
    c.identification !== "Linked" ||
    visits.some((v) => pending.includes(v.verification ?? ""))
  )
    return null;
  const v = visits[0];
  if (
    c.status === "RESOLVED_SITE" &&
    !c.requests.length &&
    v?.outcome === "RESOLVED_SITE" &&
    v.findings?.trim() &&
    v.resolution?.trim() &&
    v.verification === "Matched"
  )
    return v.actualDate;
  const r = c.requests[0],
    dc = r?.challan,
    events = r?.movements.find((m) => m.kind === "handover")?.repairs;
  if (
    c.status === "DELIVERED" &&
    c.requests.length === 1 &&
    r.status === "APPROVED" &&
    dc?.unitId === c.unitId &&
    events &&
    latestPass(events) &&
    events[1].id === dc.qcId &&
    r.movements.some(
      (m) => m.kind === "gate" && m.verification === "Matched",
    ) &&
    r.movements.some((m) => m.kind === "grn")
  )
    return dc.plan?.dispatch?.delivery?.delivered ?? null;
  return null;
}
