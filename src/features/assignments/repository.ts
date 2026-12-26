import "server-only";
import type { Transaction } from "../auth/server/repository";
import { address } from "../notifications/schemas";
export function eligible(plantId: string) {
  return {
    active: true,
    memberships: {
      some: {
        role: "FIELD_ENGINEER" as const,
        plantId,
        endedAt: null,
        plant: { active: true },
      },
    },
  };
}
export async function assignmentPanel(
  tx: Transaction,
  row: { id: string; plantId: string },
  global: boolean,
) {
  const name = { select: { displayName: true } };
  const history = await tx.assignment.findMany({
    where: { complaintId: row.id },
    include: { engineer: name, dispatcher: name },
    orderBy: [{ assignedAt: "desc" }, { id: "desc" }],
  });
  const deliveries = await tx.emailDelivery.findMany({
    where: {
      eventType: "ENGINEER_ASSIGNED",
      plantId: row.plantId,
      eventId: { in: history.map((h) => h.id) },
    },
    select: { eventId: true, status: true, lastError: true },
  });
  const active = history.find((h) => !h.endedAt);
  const engineers = global
    ? []
    : await tx.appUser.findMany({
        where: {
          ...eligible(row.plantId),
          ...(active && { id: { not: active.engineerId } }),
        },
        select: {
          id: true,
          displayName: true,
          email: true,
          _count: {
            select: {
              assignedJobs: {
                where: { endedAt: null, complaint: { plantId: row.plantId } },
              },
            },
          },
        },
        orderBy: { displayName: "asc" },
      });
  return {
    history: history.map((h) => ({
      ...h,
      mail: deliveries.find((d) => d.eventId === h.id),
    })),
    choices: engineers.map((e) => ({
      id: e.id,
      name: e.displayName,
      open: e._count.assignedJobs,
      available: address.safeParse(e.email).success,
    })),
  };
}
