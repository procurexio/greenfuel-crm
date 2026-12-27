import "server-only";
import type { PrismaClient } from "../../../generated/prisma/client.ts";
import { day, thresholds } from "../../sla/clock.ts";
import { publish } from "./routing.ts";
export async function scan(db: PrismaClient, only?: string) {
  for (const [eventType, start, end] of [
    ["SLA_OVERDUE", thresholds.Red.start, thresholds["Critical Red"].start],
    ["SLA_CRITICAL", thresholds["Critical Red"].start, 0],
  ] as const) {
    await db.$transaction(
      async (tx) => {
        const policy = await tx.mailPolicy.findUnique({ where: { eventType } });
        if (!policy?.enabled) return;
        const [{ now }] = await tx.$queryRaw<
          { now: Date }[]
        >`SELECT CURRENT_TIMESTAMP AS now`;
        const cases = await tx.complaint.findMany({
          where: {
            id: only,
            status: { not: "CLOSED" },
            plant: { active: true },
            OR: [
              {
                plant: {
                  memberships: {
                    some: {
                      role: "PLANT_ADMIN",
                      endedAt: null,
                      user: { active: true },
                    },
                  },
                },
              },
              {
                assignments: {
                  some: { endedAt: null, engineer: { active: true } },
                },
              },
            ],
            registeredAt: {
              gt: new Date(
                Math.max(
                  +policy.changedAt - start * day,
                  end ? +now - end * day : 0,
                ),
              ),
              lte: new Date(+now - start * day),
            },
            deliveries: { none: { eventType } },
          },
          orderBy: [{ registeredAt: "asc" }, { id: "asc" }],
          select: { id: true },
          take: 25,
        });
        for (const c of cases) await publish(tx, c.id, c.id, eventType);
      },
      { isolationLevel: "Serializable", timeout: 15000 },
    );
  }
}
