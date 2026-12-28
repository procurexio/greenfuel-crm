import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Identity } from "../auth/identity";
import { directoryScope, engineerPlants } from "../auth/server/policy.ts";
// One answer to "which cases may this person open, and where?" for search, alerts, photos and notes.
// It mirrors the scopes of the complaint, engineer, return and repair pages.
const held = (actor: Identity, role: "PLANT_TEAM" | "BRC") =>
  actor.grants.flatMap((g) =>
    g.role === role && g.plantId ? [g.plantId] : [],
  );
export function caseWhere(actor: Identity): Prisma.ComplaintWhereInput {
  const scope = directoryScope(actor, "complaints.read");
  if (scope?.global) return {};
  const approved = { status: "APPROVED" };
  return {
    OR: [
      { plantId: { in: scope?.ids ?? [] } },
      {
        plantId: { in: engineerPlants(actor) },
        assignments: { some: { engineerId: actor.id, endedAt: null } },
      },
      {
        plantId: { in: held(actor, "PLANT_TEAM") },
        requests: { some: approved },
      },
      {
        plantId: { in: held(actor, "BRC") },
        requests: {
          some: { ...approved, movements: { some: { kind: "handover" } } },
        },
      },
    ],
  };
}
export const caseSelect = {
  id: true,
  plantId: true,
  reference: true,
  customerName: true,
  status: true,
  registeredAt: true,
  reportedModel: true,
  reportedSerial: true,
  model: { select: { name: true } },
  unit: { select: { serialCanonical: true } },
  assignments: { where: { endedAt: null }, select: { engineerId: true } },
  requests: {
    where: { status: "APPROVED" },
    select: {
      id: true,
      movements: { where: { kind: "handover" }, take: 1, select: { id: true } },
    },
  },
} as const satisfies Prisma.ComplaintSelect;
export type CaseRow = Prisma.ComplaintGetPayload<{ select: typeof caseSelect }>;
export type Desk = "Admin" | "Engineer" | "Team" | "BRC";
// Every capacity in which this person works on the case.
export function desks(actor: Identity, c: CaseRow): Desk[] {
  const scope = directoryScope(actor, "complaints.read");
  const request = c.requests.at(0);
  const found: Desk[] = [];
  if (scope && (scope.global || scope.ids.includes(c.plantId)))
    found.push("Admin");
  if (
    engineerPlants(actor).includes(c.plantId) &&
    c.assignments.some((a) => a.engineerId === actor.id)
  )
    found.push("Engineer");
  if (request && held(actor, "PLANT_TEAM").includes(c.plantId))
    found.push("Team");
  if (request?.movements.length && held(actor, "BRC").includes(c.plantId))
    found.push("BRC");
  return found;
}
export function caseHref(actor: Identity, c: CaseRow) {
  const request = c.requests.at(0)?.id;
  const paths: Record<Desk, string> = {
    Admin: "/complaints?id=" + c.id,
    Engineer: "/my-complaints?id=" + c.id,
    Team: "/returns?id=" + request,
    BRC: "/incoming?id=" + request,
  };
  const [first] = desks(actor, c);
  return first ? paths[first] : "/";
}
