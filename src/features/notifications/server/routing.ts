import "server-only";
import type { Prisma } from "../../../generated/prisma/client.ts";
import { address } from "../schemas.ts";
import { announce } from "./notices.ts";
import { policy } from "./registry.ts";
import { queueUpdate } from "../../tracking/messages.ts";
type Db = Prisma.TransactionClient;
export async function recipients(
  tx: Db,
  id: string,
  type: string,
  actorId?: string | null,
) {
  const event = policy(type);
  if (!event) return [];
  const c = await tx.complaint.findFirst({
    where: { id, plant: { active: true } },
    select: {
      plantId: true,
      reference: true,
      status: true,
      version: true,
      modelId: true,
      registeredAt: true,
      assignments: { where: { endedAt: null }, select: { engineerId: true } },
      requests: {
        where: { status: "APPROVED" },
        select: {
          id: true,
          movements: {
            where: { kind: { in: ["handover", "plan"] } },
            orderBy: { version: "desc" },
            select: { employeeId: true, kind: true },
          },
        },
      },
    },
  });
  if (!c) return [];
  const r = c.requests[0],
    engineer = c.assignments[0]?.engineerId;
  const audience: Prisma.AppUserWhereInput[] = [];
  const destinations = new Map<string, string>();
  const field = "/my-complaints?id=" + id;
  for (const role of event.roles) {
    if (role === "Admin")
      audience.push({
        memberships: {
          some: { plantId: c.plantId, role: "PLANT_ADMIN", endedAt: null },
        },
      });
    if (role === "IT" && !c.modelId)
      audience.push({
        memberships: {
          some: { plantId: null, role: "APPLICATION_ADMIN", endedAt: null },
        },
      });
    if (role === "Participants") {
      const history = await tx.escalationEvent.findMany({
        where: { complaintId: id },
        orderBy: { version: "desc" },
        select: { kind: true, actorId: true },
      });
      const start = history.findIndex((h) => h.kind === "raise");
      if (start >= 0)
        audience.push({
          id: { in: history.slice(0, start + 1).map((h) => h.actorId) },
          memberships: {
            some: { role: "PLANT_ADMIN", plantId: c.plantId, endedAt: null },
          },
        });
    }
    if (
      role === "Engineer" &&
      engineer &&
      (type !== "SLA_CRITICAL" ||
        [
          "ASSIGNED",
          "VISIT_SCHEDULED",
          "FOLLOW_UP",
          "CUSTOMER_UNAVAILABLE",
          "RTP_RECOMMENDED",
        ].includes(c.status))
    ) {
      audience.push({
        id: engineer,
        memberships: {
          some: { plantId: c.plantId, role: "FIELD_ENGINEER", endedAt: null },
        },
      });
      destinations.set(engineer, field);
    }
    if ((role === "Team" || role === "BRC") && r) {
      const team = role === "Team";
      if (team && c.status !== "PICKUP_PENDING") continue;
      const employee = r.movements.find(
        (m) => m.kind === (team ? "plan" : "handover"),
      )?.employeeId;
      if (employee) {
        audience.push({
          id: employee,
          memberships: {
            some: {
              plantId: c.plantId,
              role: team ? "PLANT_TEAM" : "BRC",
              endedAt: null,
            },
          },
        });
        destinations.set(
          employee,
          (team ? "/returns?id=" : "/incoming?id=") + r.id,
        );
      }
    }
  }
  if (!audience.length) return [];
  const users = await tx.appUser.findMany({
    where: { active: true, OR: audience },
    orderBy: { id: "asc" },
    select: { id: true, email: true },
  });
  const seen = new Set<string>();
  return users.flatMap((u) => {
    const email = address.safeParse(u.email).data ?? null;
    if ((actorId === u.id && type === "repeat") || (email && seen.has(email)))
      return [];
    if (email) seen.add(email);
    return [
      {
        recipientId: u.id,
        emailSnapshot: email,
        plantId: c.plantId,
        reference: c.reference,
        path: destinations.get(u.id) ?? "/complaints?id=" + id,
        status: c.status,
        registeredAt: c.registeredAt,
      },
    ];
  });
}
export async function enabled(tx: Db, eventType: string) {
  return !!(await tx.mailPolicy.findUnique({ where: { eventType } }))?.enabled;
}
export async function publish(
  tx: Db,
  complaintId: string,
  eventId: string,
  eventType: string,
  actorId?: string | null,
) {
  if (!policy(eventType)) return;
  const users = await recipients(tx, complaintId, eventType, actorId);
  const everyone = users.map((u) => u.recipientId);
  // Whoever is free in the Plant Team arranges the return, so all of them hear about it.
  if (eventType === "rtp.approve") {
    const team = await tx.membership.findMany({
      where: {
        role: "PLANT_TEAM",
        endedAt: null,
        user: { active: true },
        plant: { active: true, complaints: { some: { id: complaintId } } },
      },
      select: { userId: true },
    });
    everyone.push(...team.map((m) => m.userId));
  }
  await announce(tx, { complaintId, eventId, eventType }, everyone, actorId);
  if (users.length && (await enabled(tx, eventType)))
    await tx.emailDelivery.createMany({
      skipDuplicates: true,
      data: users.map(({ recipientId, emailSnapshot, plantId }) => ({
        eventType,
        eventId,
        complaintId,
        plantId,
        recipientId,
        emailSnapshot,
        ...(!emailSnapshot && { status: "SKIPPED", lastError: "UNAVAILABLE" }),
      })),
    });
}
export async function workflowAudit(
  tx: Db,
  args: { data: Prisma.AuditEventUncheckedCreateInput },
) {
  const audit = await tx.auditEvent.create(args);
  const { complaintId: id, actorId, action } = audit;
  if (!id) return;
  await queueUpdate(tx, id, audit.id, action);
  let type = action;
  if (action === "complaint.create") {
    const c = await tx.complaint.findUniqueOrThrow({
      where: { id },
      select: { previousId: true, modelId: true },
    });
    if (!c.modelId) await publish(tx, id, audit.id, "catalog", actorId);
    if (!c.previousId) return;
    type = "repeat";
  }
  if (action === "complaint.cancel" || action === "complaint.settle")
    type = "complaint.close";
  if (action === "decision.visit.again") type = "complaint.reopen";
  if (action === "dealer.verify.catalog") type = "catalog";
  if (action === "visit.report") {
    const visit = await tx.fieldVisit.findFirstOrThrow({
      where: { assignment: { complaintId: id } },
      orderBy: { version: "desc" },
    });
    type =
      visit.verification === "Mismatch" && (await enabled(tx, "mismatch"))
        ? "mismatch"
        : (visit.outcome ?? "");
  }
  if (action === "return.plan" || action === "return.gate") {
    const movement = await tx.returnEvent.findFirstOrThrow({
      where: { request: { complaintId: id }, kind: action.slice(7) },
      orderBy: { version: "desc" },
    });
    if (action === "return.plan" && movement.mode === "pickup") type = "pickup";
    if (
      action === "return.gate" &&
      movement.verification !== "Matched" &&
      (await enabled(tx, "serial"))
    )
      type = "serial";
  }
  await publish(tx, id, audit.id, type, actorId);
}
