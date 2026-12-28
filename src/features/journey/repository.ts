import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { transaction, type Transaction } from "../auth/server/repository";
import { sessionOwner } from "../auth/server/repository";
import { digestToken } from "../auth/server/session";
import {
  directoryScope,
  engineerPlants,
  hasAccountAccess,
  requireAccess,
} from "../auth/server/policy";
import { identities } from "../complaints/identity-repository";
import { plantDay } from "@/lib/time";
import { z } from "zod";
import {
  batchSize,
  nextStep,
  type Facts,
  type Owner,
  type Step,
} from "./steps";
const select = {
  id: true,
  reference: true,
  status: true,
  customerName: true,
  creatorId: true,
  customerId: true,
  unitId: true,
  modelId: true,
  reportedModel: true,
  reportedSerial: true,
  registeredAt: true,
  details: true,
  original: true,
  plant: { select: { name: true } },
  model: { select: { name: true } },
  unit: { select: { serialCanonical: true } },
  assignments: {
    select: {
      endedAt: true,
      engineer: { select: { displayName: true } },
      visits: {
        orderBy: { version: "desc" },
        take: 1,
        select: {
          version: true,
          kind: true,
          plannedDate: true,
          plannedTime: true,
          followUp: true,
        },
      },
    },
  },
  requests: {
    where: { status: { in: ["PENDING", "APPROVED"] } },
    orderBy: { requestedAt: "desc" },
    take: 1,
    select: {
      id: true,
      movements: {
        orderBy: { version: "desc" },
        select: {
          kind: true,
          details: true,
          repairs: {
            where: { kind: { in: ["start", "complete"] } },
            orderBy: { version: "desc" },
            take: 1,
            select: { kind: true },
          },
        },
      },
      challan: { select: { plan: { select: { expected: true } } } },
    },
  },
} as const satisfies Prisma.ComplaintSelect;
type Row = Prisma.ComplaintGetPayload<{ select: typeof select }>;
function describe(
  c: Row,
  known: { verified: boolean; observed: string | null },
) {
  const request = c.requests.at(0);
  const facts: Facts = {
    status: c.status,
    portal: !c.creatorId,
    customer: !!c.customerId,
    unit: !!c.unitId,
    verified: known.verified,
    reported: !!c.reportedSerial,
    observed: known.observed,
    grn: !!request?.movements.some((m) => m.kind === "grn"),
    dc: !!request?.challan,
    plan: !!request?.challan?.plan,
    started: request?.movements.some((m) => m.repairs[0]?.kind === "start"),
  };
  const step = nextStep(facts);
  const visit = c.assignments
    .flatMap((a) => a.visits)
    .sort((a, b) => b.version - a.version)[0];
  const details = c.details as Record<string, string>;
  const plan = request?.movements.find((m) => m.kind === "plan")?.details as
    Record<string, string> | undefined;
  const due =
    c.status === "VISIT_SCHEDULED"
      ? visit?.plannedDate.toISOString().slice(0, 10)
      : c.status === "FOLLOW_UP"
        ? visit?.followUp?.toISOString().slice(0, 10)
        : ["PICKUP_PENDING", "DROP_OFF_PENDING"].includes(c.status)
          ? plan?.expected
          : c.status === "DISPATCHED"
            ? request?.challan?.plan?.expected?.toISOString().slice(0, 10)
            : null;
  return {
    id: c.id,
    requestId: request?.id ?? null,
    reference: c.reference,
    status: c.status,
    customer: c.customerName,
    product: c.model?.name ?? c.reportedModel,
    serial: c.unit?.serialCanonical ?? c.reportedSerial,
    issue: details.issue,
    phone: details.phone || null,
    place: [
      details.address,
      details.city,
      (c.original as Record<string, string>).state,
    ]
      .filter(Boolean)
      .join(", "),
    plant: c.plant.name,
    engineer:
      c.assignments.find((a) => !a.endedAt)?.engineer.displayName ?? null,
    registeredAt: c.registeredAt,
    due: due || null,
    time: c.status === "VISIT_SCHEDULED" ? (visit?.plannedTime ?? null) : null,
    facts,
    step,
  };
}
export type Work = ReturnType<typeof describe>;
export async function journeys(tx: Transaction, ids: string[]) {
  const known = await identities(tx, ids);
  const rows = ids.length
    ? await tx.complaint.findMany({ where: { id: { in: ids } }, select })
    : [];
  return new Map(rows.map((c) => [c.id, describe(c, known.get(c.id)!)]));
}
export async function journey(tx: Transaction, id: string) {
  return (await journeys(tx, [id])).get(id)!;
}
const stages: Record<Owner, string[]> = {
  Admin: [
    "NEW",
    "FOLLOW_UP",
    "RTP_PENDING",
    "RESOLVED_SITE",
    "DELIVERED",
    "RECEIVED",
    "REPAIR_REVIEW",
  ],
  Engineer: [],
  Team: [
    "RTP_APPROVED",
    "PICKUP_PENDING",
    "DROP_OFF_PENDING",
    "PICKED_UP",
    "RECEIVED",
  ],
  BRC: [
    "HANDED_OVER",
    "DIAGNOSIS",
    "REPAIR",
    "WAITING_PARTS",
    "QC_PENDING",
    "REWORK",
    "QC_PASSED",
    "READY_DISPATCH",
    "DISPATCHED",
    "REPAIR_REVIEW",
  ],
};
export function work(token: string, input?: unknown) {
  const batch = z.coerce.number().int().min(1).max(1000).catch(1).parse(input);
  const skip = (batch - 1) * batchSize;
  return transaction(async (tx) => {
    const digest = digestToken(token);
    const actor = digest ? await sessionOwner(digest, tx) : null;
    requireAccess(actor && hasAccountAccess(actor));
    const [{ now }] = await tx.$queryRaw<
      { now: Date }[]
    >`SELECT CURRENT_TIMESTAMP(3) AS now`;
    const scope = directoryScope(actor, "complaints.read");
    const held = (role: "PLANT_TEAM" | "BRC") =>
      actor.grants.flatMap((g) =>
        g.role === role && g.plantId ? [g.plantId] : [],
      );
    const places: [Owner, string[]][] = [
      ["Admin", scope?.global ? [] : (scope?.ids ?? [])],
      ["Engineer", engineerPlants(actor)],
      ["Team", held("PLANT_TEAM")],
      ["BRC", held("BRC")],
    ];
    const desks = [];
    for (const [owner, ids] of places) {
      if (!ids.length) continue;
      const rows = await tx.complaint.findMany({
        where: {
          plantId: { in: ids },
          status: stages[owner].length
            ? { in: stages[owner] }
            : { not: "CLOSED" },
          ...(owner === "Engineer" && {
            assignments: { some: { engineerId: actor.id, endedAt: null } },
          }),
        },
        orderBy: [{ registeredAt: "asc" }, { id: "asc" }],
        skip,
        take: batchSize + 1,
        select: { id: true },
      });
      const list = rows.slice(0, batchSize).map((r) => r.id);
      const known = await journeys(tx, list);
      const items = list.map((id) => known.get(id)!);
      desks.push({
        owner,
        more: rows.length > batchSize,
        mine: items.filter((i) => i.step?.owner === owner),
        waiting: items.filter(
          (i) => i.step && i.step.owner !== owner && owner !== "Admin",
        ),
      });
    }
    const catalog = scope?.global
      ? await tx.complaint.findMany({
          where: { identification: "Pending model", status: { not: "CLOSED" } },
          orderBy: [{ registeredAt: "asc" }, { id: "asc" }],
          skip,
          take: batchSize + 1,
          select: {
            id: true,
            reference: true,
            reportedModel: true,
            catalogRequest: true,
            registeredAt: true,
            plant: { select: { name: true } },
          },
        })
      : null;
    return {
      name: actor.displayName,
      now: now.getTime(),
      today: plantDay(now),
      batch,
      desks,
      moreCatalog: (catalog?.length ?? 0) > batchSize,
      catalog: catalog?.slice(0, batchSize) ?? null,
    };
  });
}
export type Desk = Awaited<ReturnType<typeof work>>["desks"][number];
export type { Step };
