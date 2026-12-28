import "server-only";
import { z } from "zod";
import { plantDay } from "@/lib/time";
import {
  directoryScope,
  engineerPlants,
  hasAccountAccess,
  requireAccess,
} from "../auth/server/policy";
import { transaction } from "../auth/server/repository";
import { size } from "../admin/schemas";
import { person } from "../cases/service";
const day = 86_400_000;
export const shift = (date: string, days: number) =>
  new Date(new Date(date).getTime() + days * day).toISOString().slice(0, 10);
// Weeks start on Monday.
export const monday = (date: string) =>
  shift(date, -((new Date(date).getUTCDay() + 6) % 7));
const limit = 400;
export function calendar(token: string, input: unknown) {
  return transaction(async (tx) => {
    const actor = await person(tx, token);
    requireAccess(hasAccountAccess(actor));
    const f = z
      .object({
        week: z.iso.date().optional().catch(undefined),
        plantId: z.uuid().optional().catch(undefined),
        page: z.coerce.number().int().min(1).max(1000).catch(1),
      })
      .parse(input);
    const scope = directoryScope(actor, "complaints.read");
    const own = engineerPlants(actor);
    requireAccess(scope || own.length);
    const today = plantDay(new Date());
    const start = monday(f.week ?? today);
    const days = Array.from({ length: 7 }, (_, i) => shift(start, i));
    const plants = scope
      ? await tx.plant.findMany({
          where: {
            active: true,
            ...(!scope.global && { id: { in: scope.ids } }),
          },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : [];
    requireAccess(!f.plantId || plants.some((p) => p.id === f.plantId));
    const plantId = f.plantId ?? plants.at(0)?.id;
    // An administrator sees the engineers of one plant. An engineer sees only their own days.
    const found = scope
      ? await tx.appUser.findMany({
          where: {
            active: true,
            memberships: {
              some: { role: "FIELD_ENGINEER", endedAt: null, plantId },
            },
          },
          select: { id: true, displayName: true },
          orderBy: [{ displayName: "asc" }, { id: "asc" }],
          skip: (f.page - 1) * size,
          take: size + 1,
        })
      : [{ id: actor.id, displayName: actor.displayName }];
    const engineers = found.slice(0, size);
    const range = { gte: new Date(days[0]), lte: new Date(days[6]) };
    const visits = await tx.fieldVisit.findMany({
      where: {
        assignment: {
          engineerId: { in: engineers.map((e) => e.id) },
          complaint: { plantId: scope ? plantId : { in: own } },
        },
        OR: [
          {
            kind: { in: ["schedule", "reschedule"] },
            plannedDate: range,
            assignment: {
              endedAt: null,
              complaint: { status: "VISIT_SCHEDULED" },
            },
          },
          { kind: "report", actualDate: range },
          {
            kind: "report",
            followUp: range,
            assignment: { endedAt: null, complaint: { status: "FOLLOW_UP" } },
          },
        ],
      },
      orderBy: [{ plannedDate: "asc" }, { plannedTime: "asc" }],
      take: limit,
      select: {
        id: true,
        kind: true,
        plannedDate: true,
        plannedTime: true,
        actualDate: true,
        followUp: true,
        outcome: true,
        assignment: {
          select: {
            endedAt: true,
            engineerId: true,
            visits: {
              orderBy: { version: "desc" },
              take: 1,
              select: { id: true },
            },
            complaint: {
              select: {
                id: true,
                reference: true,
                customerName: true,
                status: true,
                details: true,
              },
            },
          },
        },
      },
    });
    const entries = visits.flatMap((v) => {
      const { complaint: c, engineerId, endedAt } = v.assignment;
      const latest = v.assignment.visits.at(0)?.id === v.id;
      const common = {
        engineerId,
        customer: c.customerName,
        city: (c.details as Record<string, string>).city || null,
        href: scope
          ? "/complaints?id=" + c.id
          : endedAt
            ? null
            : "/my-complaints?id=" + c.id,
      };
      const items = [];
      const on = (date: Date | null) => date?.toISOString().slice(0, 10) ?? "";
      if (v.kind !== "report") {
        // An earlier date that was moved is no longer a visit.
        if (latest)
          items.push({
            ...common,
            key: v.id,
            date: on(v.plannedDate),
            time: v.plannedTime,
            state: "booked" as const,
          });
      } else {
        if (days.includes(on(v.actualDate)))
          items.push({
            ...common,
            key: v.id,
            date: on(v.actualDate),
            time: v.plannedTime,
            state: "done" as const,
          });
        if (
          latest &&
          !endedAt &&
          c.status === "FOLLOW_UP" &&
          days.includes(on(v.followUp))
        )
          items.push({
            ...common,
            key: v.id + "-next",
            date: on(v.followUp),
            time: null,
            state: "planned" as const,
          });
      }
      return items;
    });
    return {
      today,
      days,
      previous: shift(start, -7),
      next: shift(start, 7),
      plants,
      plantId,
      oversees: !!scope,
      page: f.page,
      more: found.length > size,
      engineers,
      entries,
      full: visits.length === limit,
    };
  });
}
export type Calendar = Awaited<ReturnType<typeof calendar>>;
export type Entry = Calendar["entries"][number];
