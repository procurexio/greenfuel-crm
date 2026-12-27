import { workflowAudit } from "../notifications/server/routing";
import "server-only";
import { transaction, sessionOwner } from "../auth/server/repository";
import { digestToken } from "../auth/server/session";
import { engineerPlants, permits, requireAccess } from "../auth/server/policy";
import { transitionVisit } from "../complaints/workflow";
import { RuleError } from "../admin/schemas";
import { visitCommand, verification } from "./schemas";
export function saveVisit(token: string, input: unknown) {
  return transaction(async (tx) => {
    const digest = digestToken(token);
    const actor = digest ? await sessionOwner(digest, tx) : null;
    requireAccess(actor);
    const v = visitCommand.parse(input);
    const { id, assignmentId, version, kind, reason } = v;
    const assignment = await tx.assignment.findFirstOrThrow({
      where: {
        id: assignmentId,
        complaintId: id,
        engineerId: actor.id,
        endedAt: null,
        complaint: { version, plantId: { in: engineerPlants(actor) } },
      },
      select: {
        engineerId: true,
        complaint: {
          select: {
            id: true,
            plantId: true,
            status: true,
            version: true,
            reportedSerial: true,
            creatorId: true,
            unit: { select: { serialCanonical: true, plantId: true } },
          },
        },
      },
    });
    const c = assignment.complaint;
    requireAccess(
      permits(actor, "visits.record", {
        plantId: c.plantId,
        assignedEngineerId: assignment.engineerId,
      }) &&
        (!c.unit || c.unit.plantId === c.plantId),
    );
    const last = await tx.fieldVisit.findFirst({
      where: { assignment: { complaintId: id } },
      orderBy: { version: "desc" },
    });
    if (!c.creatorId && !c.unit) {
      if (last?.observedSerial)
        throw new RuleError("Wait for Plant Admin verification.");
      if (
        v.kind === "report" &&
        v.outcome !== "CUSTOMER_UNAVAILABLE" &&
        (v.outcome !== "FOLLOW_UP" ||
          !v.observedSerial ||
          v.inspected !== "yes" ||
          v.repair ||
          v.resolution)
      )
        throw new RuleError(
          "Record the observed serial and a further visit before repair.",
        );
    }
    await transitionVisit(tx, c, actor.id, v);
    const common = { assignmentId, version: version + 1, kind, reason };
    if (v.kind === "report") {
      requireAccess(last && last.kind !== "report");
      const {
        condition,
        problem,
        findings,
        repair,
        resolution,
        remarks,
        outcome,
        observedSerial,
      } = v;
      const inspected = v.inspected === "yes";
      await tx.fieldVisit.create({
        data: {
          ...common,
          plannedDate: last.plannedDate,
          plannedTime: last.plannedTime,
          actualDate: new Date(v.actualDate),
          available: v.available === "yes",
          inspected,
          observedSerial,
          verification: inspected
            ? verification(
                observedSerial,
                c.reportedSerial,
                c.unit?.serialCanonical ?? null,
              )
            : null,
          condition,
          problem,
          findings,
          repair,
          resolution,
          remarks,
          outcome,
          followUp: v.followUp ? new Date(v.followUp) : null,
        },
      });
    } else {
      const plannedDate = new Date(v.plannedDate);
      const plannedTime = v.plannedTime || null;
      if (
        kind === "reschedule" &&
        last?.plannedDate.getTime() === plannedDate.getTime() &&
        last.plannedTime === plannedTime
      )
        throw new RuleError("Change the date or time to reschedule.");
      await tx.fieldVisit.create({
        data: { ...common, plannedDate, plannedTime },
      });
    }
    await workflowAudit(tx, {
      data: {
        actorId: actor.id,
        complaintId: id,
        plantId: c.plantId,
        action: "visit." + kind,
      },
    });
    return id;
  });
}
