import "server-only";
import { z } from "zod";
import { transaction } from "../auth/server/repository";
import { directoryActor } from "../auth/server/service";
import { permits, requireAccess } from "../auth/server/policy";
import { RuleError } from "../admin/schemas";
import { transitionToAssigned } from "../complaints/workflow";
import {
  enqueueAssignment,
  eligibleEmail,
} from "../notifications/server/service";
import { eligible } from "./repository";

const command = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("assign"),
    engineerId: z.uuid(),
    reason: z.string().trim().max(1000).default(""),
  }),
  z.object({ action: z.literal("recover"), assignmentId: z.uuid() }),
]);
export function manageAssignment(
  token: string,
  input: Record<string, unknown>,
) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "complaints.read", tx);
    requireAccess(!scope.global);
    const { id, version } = z
      .object({ id: z.uuid(), version: z.coerce.number().int().positive() })
      .parse(input);
    const cmd = command.parse(input);
    const row = await tx.complaint.findFirstOrThrow({
      where: {
        id,
        version,
        plantId: { in: scope.ids },
        plant: { active: true },
      },
      select: {
        id: true,
        version: true,
        status: true,
        creatorId: true,
        reportedSerial: true,
        customerId: true,
        identification: true,
        unitId: true,
        plantId: true,
        assignments: {
          where: { endedAt: null },
          select: { id: true, engineerId: true },
        },
      },
    });
    const { plantId } = row;
    requireAccess(
      row.status !== "CLOSED" &&
        (row.creatorId ||
          (row.customerId &&
            ((row.unitId && row.identification === "Linked") ||
              (!row.unitId && !row.reportedSerial)))),
    );
    const current = row.assignments[0];
    requireAccess(permits(actor, "complaints.assign", { plantId }));
    const audit = (action: string, subjectId: string) =>
      tx.auditEvent.create({
        data: {
          action,
          subjectId,
          actorId: actor.id,
          complaintId: id,
          plantId,
        },
        select: { id: true },
      });
    if (cmd.action === "recover") {
      requireAccess(current && current.id === cmd.assignmentId);
      const emailSnapshot = await eligibleEmail(
        tx,
        current.engineerId,
        plantId,
      );
      if (!emailSnapshot)
        throw new RuleError("Correct the engineer email in Employees first.");
      const changed = await tx.emailDelivery.updateMany({
        where: {
          eventId: current.id,
          eventType: "ENGINEER_ASSIGNED",
          recipientId: current.engineerId,
          plantId,
          status: { in: ["FAILED", "SKIPPED"] },
        },
        data: {
          emailSnapshot,
          status: "PENDING",
          attempts: 0,
          nextAttemptAt: new Date(),
          lastError: null,
        },
      });
      requireAccess(changed.count === 1);
      await audit("assignment.email.recovered", current.engineerId);
      return id;
    }
    const { engineerId, reason } = cmd;
    if (current && (!reason || current.engineerId === engineerId))
      throw new RuleError(
        "Select a different engineer and give the transfer reason.",
      );
    requireAccess(
      await tx.appUser.findFirst({
        where: { id: engineerId, ...eligible(plantId) },
        select: { id: true },
      }),
    );
    await transitionToAssigned(tx, row, actor.id, !!current);
    if (current)
      requireAccess(
        (await tx.$executeRaw`UPDATE assignment SET ended_at=CURRENT_TIMESTAMP WHERE id=${current.id}::uuid AND ended_at IS NULL`) ===
          1,
      );
    const event = await tx.assignment.create({
      data: {
        engineerId,
        assignedBy: actor.id,
        complaintId: id,
        reason: reason || null,
      },
    });
    await audit(
      current ? "complaint.reassigned" : "complaint.assigned",
      engineerId,
    );
    const result = await enqueueAssignment(tx, {
      id: event.id,
      complaintId: id,
      engineerId,
      plantId,
    });
    requireAccess(result.count === 1);
    return id;
  });
}
