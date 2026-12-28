import "server-only";
import { z } from "zod";
import type { Prisma } from "@/generated/prisma/client";
import { transaction } from "../auth/server/repository";
import { directoryActor } from "../auth/server/service";
import { requireAccess } from "../auth/server/policy";
import { size } from "../admin/schemas";
import { sources } from "../complaints/schemas";
import { activeKinds, bands, range, type Band } from "./clock";
import { stage, teams } from "./stage";
import { identities } from "../complaints/identity-repository";
export const statuses = Object.values(teams).flat();
const term = z.string().trim().max(150).default("");
const filters = z.object({
  q: term,
  plantId: z.union([z.uuid(), z.literal("")]).default(""),
  engineer: term,
  state: term,
  zone: term,
  source: z.enum(["", ...sources]).default(""),
  band: z.enum(["", ...bands]).default(""),
  team: z.enum(["", ...Object.keys(teams)]).default(""),
  status: z.enum(["", ...statuses]).default(""),
  escalated: z.enum(["", "open"]).default(""),
  sort: z.enum(["urgent", "newest"]).default("urgent"),
  page: z.coerce.number().int().positive().max(100000).default(1),
});
export function monitor(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { scope } = await directoryActor(token, "complaints.read", tx);
    const f = filters.parse(input);
    requireAccess(!f.plantId || scope.global || scope.ids.includes(f.plantId));
    const [{ at }] = await tx.$queryRaw<
      { at: Date }[]
    >`SELECT CURRENT_TIMESTAMP(3) AS at`;
    const now = at.getTime();
    const match = { contains: f.q, mode: "insensitive" as const };
    const plantId = f.plantId || (scope.global ? undefined : { in: scope.ids });
    const review = {
      movements: { some: { kind: "gate", verification: { not: "Matched" } } },
    };
    const serial = {
      status: "RECEIVED",
      requests: { some: review },
      decisions: { none: { kind: { startsWith: "serial." } } },
    };
    const team = f.team
      ? { status: { in: teams[f.team as keyof typeof teams] } }
      : {};
    const where: Prisma.ComplaintWhereInput = {
      plantId,
      status: f.status || { not: "CLOSED" },
      source: f.source || undefined,
      AND: [
        f.team === "Plant Admin"
          ? { OR: [team, serial] }
          : f.team === "Plant Team"
            ? { ...team, NOT: serial }
            : team,
        ...(f.state
          ? [{ original: { path: ["state"], equals: f.state } }]
          : []),
        ...(f.zone ? [{ original: { path: ["zone"], equals: f.zone } }] : []),
      ],
      ...(f.escalated && {
        escalations: { some: { next: null, kind: { in: activeKinds } } },
      }),
      ...(f.engineer && {
        assignments: {
          some: {
            endedAt: null,
            engineer: {
              displayName: { contains: f.engineer, mode: "insensitive" },
            },
          },
        },
      }),
      ...(f.q && {
        OR: [
          { reference: match },
          { customerName: match },
          { reportedModel: match },
          { reportedSerial: match },
          { model: { name: match } },
          { unit: { serialCanonical: match } },
        ],
      }),
    };
    const counts = {} as Record<Band, number>;
    for (const key of bands)
      counts[key] =
        f.band && key !== f.band
          ? 0
          : await tx.complaint.count({
              where: { ...where, registeredAt: range(key, now) },
            });
    const total = Object.values(counts).reduce((n, v) => n + v, 0);
    const plants = await tx.plant.findMany({
      where: scope.global ? {} : { id: { in: scope.ids }, active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });
    const rows = await tx.complaint.findMany({
      where: { ...where, ...(f.band && { registeredAt: range(f.band, now) }) },
      orderBy: [
        { registeredAt: f.sort === "urgent" ? "asc" : "desc" },
        { id: "asc" },
      ],
      skip: (f.page - 1) * size,
      take: size,
      select: {
        id: true,
        reference: true,
        registeredAt: true,
        customerName: true,
        source: true,
        status: true,
        customerId: true,
        unitId: true,
        reportedSerial: true,
        reportedModel: true,
        plant: { select: { name: true } },
        model: { select: { name: true } },
        unit: { select: { serialCanonical: true } },
        assignments: {
          where: { endedAt: null },
          select: { engineer: { select: { displayName: true } } },
          take: 1,
        },
        history: {
          select: { status: true, occurredAt: true },
          orderBy: { occurredAt: "desc" },
        },
        events: {
          where: {
            NOT: [
              { action: { startsWith: "escalation." } },
              { action: "assignment.email.recovered" },
            ],
          },
          select: { action: true, occurredAt: true },
          orderBy: { occurredAt: "desc" },
        },
        requests: {
          where: { status: { in: ["APPROVED", "PENDING"] } },
          select: {
            id: true,
            movements: {
              where: { kind: { in: ["gate", "grn"] } },
              select: { kind: true, verification: true, recordedAt: true },
            },
          },
        },
        escalations: {
          orderBy: { version: "desc" },
          take: 1,
          select: { kind: true },
        },
      },
    });
    const known = await identities(
      tx,
      rows.map((r) => r.id),
    );
    return {
      now,
      global: scope.global,
      f,
      plants,
      counts,
      total,
      more: f.page * size < total,
      rows: rows.map((c) => ({
        ...c,
        stage: stage({ ...c, verified: known.get(c.id)?.verified }, now),
        last: new Date(
          Math.max(
            c.registeredAt.getTime(),
            c.events[0]?.occurredAt.getTime() ?? 0,
            c.history[0]?.occurredAt.getTime() ?? 0,
          ),
        ),
        open: activeKinds.includes(c.escalations[0]?.kind ?? ""),
      })),
    };
  });
}
