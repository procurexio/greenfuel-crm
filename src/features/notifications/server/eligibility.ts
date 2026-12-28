import "server-only";
import type { Prisma } from "../../../generated/prisma/client.ts";
import { enabled, recipients } from "./routing.ts";
import { eligibleEmail } from "./service.ts";
import { ageBand } from "../../sla/clock.ts";
type Delivery = {
  recipientId: string;
  plantId: string;
  eventId: string;
  complaintId: string | null;
  eventType: string;
};
export async function eligibleDelivery(
  tx: Prisma.TransactionClient,
  d: Delivery,
) {
  const { eventType: type, complaintId: id, recipientId, plantId } = d;
  if (!(await enabled(tx, type))) return null;
  if (type === "ENGINEER_ASSIGNED") {
    if (
      id &&
      !(await tx.assignment.findFirst({
        where: {
          id: d.eventId,
          complaintId: id,
          engineerId: recipientId,
          endedAt: null,
          complaint: { plantId, status: { not: "CLOSED" } },
        },
      }))
    )
      return null;
    return {
      assignment: true,
      email: await eligibleEmail(tx, recipientId, plantId),
    };
  }
  if (!id) return null;
  const target = (await recipients(tx, id, type)).find(
    (r) => r.recipientId === recipientId && r.plantId === plantId,
  );
  if (!target) return null;
  const { status, registeredAt, path, reference } = target;
  if (
    type.startsWith("SLA_") &&
    (status === "CLOSED" ||
      ageBand(registeredAt).band !==
        (type === "SLA_OVERDUE" ? "Red" : "Critical Red"))
  )
    return null;
  if (type === "complaint.close" && status !== "CLOSED") return null;
  if (
    status === "CLOSED" &&
    ![
      "rating.low",
      "complaint.close",
      "escalation.closure",
      "escalation.resolve",
    ].includes(type)
  )
    return null;
  return { email: target.emailSnapshot, content: { type, reference, path } };
}
