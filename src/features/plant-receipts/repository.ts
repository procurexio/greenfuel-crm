import { queues } from "../dispatch/schemas";
import { incomingStages } from "../repairs/schemas";
import { visitHistory } from "../field-visits/repository";
import "server-only";
import { z } from "zod";
import {
  transaction,
  sessionOwner,
  type Transaction,
} from "../auth/server/repository";
import { digestToken } from "../auth/server/session";
import { permits, requireAccess } from "../auth/server/policy";
import { productHistory } from "../field-visits/repository";
import { size } from "../admin/schemas";
import { journeys } from "../journey/repository";
import { room } from "../cases/service";
import { choices, stages } from "./schemas";
export async function operator(
  tx: Transaction,
  token: string,
  incoming: boolean,
) {
  const digest = digestToken(token),
    actor = digest ? await sessionOwner(digest, tx) : null;
  requireAccess(actor);
  const global = permits(actor, "access.manage");
  const ids = actor.grants.flatMap((g) =>
    g.plantId &&
    permits(actor, incoming ? "incoming.read" : "returns.read", {
      plantId: g.plantId,
    })
      ? [g.plantId]
      : [],
  );
  requireAccess(global || ids.length);
  return { actor, global, ids };
}
export function employeeWhere(plantId: string, brc: boolean) {
  return {
    active: true,
    memberships: {
      some: {
        role: brc ? ("BRC" as const) : ("PLANT_TEAM" as const),
        plantId,
        endedAt: null,
        plant: { active: true },
      },
    },
  };
}
const name = { select: { displayName: true } };
export function returns(token: string, input: unknown, incoming = false) {
  return transaction(async (tx) => {
    const { actor, global, ids } = await operator(tx, token, incoming);
    const f = z
      .object({
        q: z.string().trim().max(128).default(""),
        stage: z
          .string()
          .refine(
            (v) =>
              !v ||
              Object.hasOwn(queues, v) ||
              Object.hasOwn(incoming ? incomingStages : choices, v),
          )
          .default(""),
        id: z.uuid().optional(),
        page: z.coerce.number().int().min(1).max(100000).default(1),
      })
      .parse(input);
    const match = { contains: f.q, mode: "insensitive" as const };
    const shippingScope = ids.filter((plantId) =>
      permits(actor, incoming ? "dispatch.record" : "reports.plant", {
        plantId,
      }),
    );
    const shippingFilter = Object.hasOwn(queues, f.stage);
    const state = shippingFilter ? "READY_DISPATCH" : f.stage;
    const scope = shippingFilter ? shippingScope : ids;
    const rows = await tx.rtpRequest.findMany({
      where: {
        id: f.id,
        status: "APPROVED",
        complaint: {
          ...(!global && { plantId: { in: scope } }),
          status: Object.hasOwn(stages, state)
            ? state
            : {
                in: Object.keys(incoming ? incomingStages : stages).filter(
                  (k) => f.id || k !== "CLOSED",
                ),
              },
        },
        ...(f.stage === "pendingDC" && { challan: null }),
        ...(f.stage === "registered" && { challan: { plan: null } }),
        ...(f.stage === "prepared" && { challan: { plan: { isNot: null } } }),
        ...(incoming && { movements: { some: { kind: "handover" } } }),
        ...(state === "failed" && { movements: { some: { kind: "failed" } } }),
        ...(state === "review" && {
          movements: {
            some: { kind: "gate", verification: { not: "Matched" } },
          },
        }),
        ...(state === "grn" && {
          movements: { some: { kind: "gate" }, none: { kind: "grn" } },
        }),
        ...(state === "handover" && {
          AND: [
            { movements: { some: { kind: "gate", verification: "Matched" } } },
            {
              movements: { some: { kind: "grn" }, none: { kind: "handover" } },
            },
          ],
        }),
        ...(!f.id &&
          f.q && {
            OR: [
              { complaint: { reference: match } },
              { complaint: { unit: { serialCanonical: { contains: f.q } } } },
              {
                challan: {
                  ...(!global && { plantId: { in: shippingScope } }),
                  OR: [
                    { number: match },
                    { plan: { tracking: match } },
                    { plan: { courier: match } },
                  ],
                },
              },
              { complaint: { customerName: match } },
              { complaint: { reportedSerial: { contains: f.q } } },
              { movements: { some: { reference: match } } },
              ...(z.uuid().safeParse(f.q).success ? [{ id: f.q }] : []),
            ],
          }),
      },
      include: {
        visit: true,
        reviewer: name,
        complaint: {
          include: {
            closures: { orderBy: { version: "desc" }, take: 1 },
            plant: { select: { name: true } },
            model: { select: { name: true } },
            unit: { select: { serialCanonical: true } },
            decisions: {
              orderBy: { version: "asc" },
              include: { actor: name },
            },
            assignments: {
              where: { endedAt: null },
              select: { engineer: name },
            },
          },
        },
        movements: {
          where: incoming ? { kind: { in: ["gate", "grn", "handover"] } } : {},
          orderBy: { version: "desc" },
          include: {
            actor: name,
            employee: name,
            repairs: {
              orderBy: { version: "desc" },
              take: 3,
              select: {
                id: true,
                completionId: true,
                actual: true,
                kind: true,
              },
            },
          },
        },
      },
      orderBy: [{ decidedAt: "desc" }, { id: "desc" }],
      take: f.id ? 1 : size + 1,
      skip: f.id ? 0 : (f.page - 1) * size,
    });
    const c = f.id ? rows[0]?.complaint : null;
    const manage =
      !!c &&
      !incoming &&
      !global &&
      permits(actor, "receipt.record", { plantId: c.plantId });
    const repair =
      !!c &&
      incoming &&
      !global &&
      permits(actor, "repair.record", { plantId: c.plantId });
    const monitor =
      !!c &&
      (global ||
        repair ||
        permits(actor, "reports.plant", { plantId: c.plantId }));
    const job = rows[0]?.movements.find((m) => m.kind === "handover");
    const history =
      monitor && job
        ? await tx.repairEvent.findMany({
            where: { jobId: job.id },
            include: { actor: name, performer: name },
            orderBy: { version: "desc" },
          })
        : [];
    const staff = async (brc: boolean) =>
      (manage || (repair && brc)) && c
        ? tx.appUser.findMany({
            where: {
              ...employeeWhere(c.plantId, brc),
              ...(brc && !repair && { id: { not: actor.id } }),
            },
            select: { id: true, displayName: true },
            orderBy: { displayName: "asc" },
          })
        : [];
    const shippingIds = rows
      .filter((r) => global || shippingScope.includes(r.complaint.plantId))
      .map((r) => r.id);
    const challans = shippingIds.length
      ? await tx.challan.findMany({
          where: { requestId: { in: shippingIds } },
          include: {
            actor: name,
            plan: {
              include: {
                actor: name,
                dispatch: {
                  include: {
                    delivery: { include: { actor: name } },
                    actor: name,
                  },
                },
              },
            },
          },
        })
      : [];
    const [{ now }] = await tx.$queryRaw<
      { now: Date }[]
    >`SELECT clock_timestamp() AS now`;
    const works = await journeys(
      tx,
      rows.map((r) => r.complaintId),
    );
    return {
      now,
      works,
      me: actor.id,
      global,
      challans,
      shippingIds,
      showShipping: global || shippingScope.length > 0,
      incoming,
      repair,
      monitor,
      history,
      visits: monitor && c ? await visitHistory(tx, c.id) : [],
      f,
      rows: rows.slice(0, size),
      more: rows.length > size,
      manage,
      team: await staff(false),
      brc: await staff(true),
      room: c ? await room(tx, actor, c.id) : null,
      previous: c && incoming ? await productHistory(tx, c) : [],
    };
  });
}
