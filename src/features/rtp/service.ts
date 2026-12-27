import { workflowAudit } from "../notifications/server/routing";
import "server-only";
import { command } from "./schemas";
import { transaction, sessionOwner } from "../auth/server/repository";
import { digestToken } from "../auth/server/session";
import {
  requireAccess,
  permits,
  engineerPlants,
  directoryScope,
} from "../auth/server/policy";
import { transitionRtp } from "../complaints/workflow";
import { eligible } from "../assignments/repository";
import { RuleError } from "../admin/schemas";
export function changeRtp(token: string, input: unknown) {
  return transaction(async (tx) => {
    const digest = digestToken(token);
    const actor = digest ? await sessionOwner(digest, tx) : null;
    requireAccess(actor);
    const cmd = command.parse(input);
    const { id, assignmentId, version, action } = cmd;
    const scope = directoryScope(actor, "complaints.read");
    const plants = action === "submit" ? engineerPlants(actor) : scope?.ids;
    requireAccess(plants?.length);
    const row = await tx.complaint.findFirstOrThrow({
      where: { id, version, plantId: { in: plants }, plant: { active: true } },
      select: { id: true, status: true, version: true, plantId: true },
    });
    const { plantId } = row;
    const active = await tx.assignment.findFirstOrThrow({
      where: {
        id: assignmentId,
        complaintId: id,
        endedAt: null,
        engineer: eligible(plantId),
      },
      select: { engineerId: true },
    });
    let requestId: string;
    if (cmd.action === "submit") {
      requireAccess(
        permits(actor, "rtp.request", {
          plantId,
          assignedEngineerId: active.engineerId,
        }),
      );
      const visit = await tx.fieldVisit.findFirstOrThrow({
        where: { assignment: { complaintId: id } },
        orderBy: { version: "desc" },
        select: { id: true, outcome: true },
      });
      requireAccess(
        visit.id === cmd.visitId && visit.outcome === "RTP_RECOMMENDED",
      );
      await transitionRtp(tx, row, actor.id, action);
      const request = await tx.rtpRequest.create({
        data: {
          complaintId: id,
          visitId: visit.id,
          requestedBy: actor.id,
          reason: cmd.reason,
          remarks: cmd.remarks || null,
        },
      });
      requestId = request.id;
    } else {
      requireAccess(
        !scope?.global &&
          actor.id !== active.engineerId &&
          permits(actor, "rtp.decide", { plantId }),
      );
      requestId = cmd.requestId;
      const request = await tx.rtpRequest.findFirstOrThrow({
        where: {
          id: requestId,
          complaintId: id,
          status: "PENDING",
          visit: {
            assignment: { complaintId: id },
            outcome: "RTP_RECOMMENDED",
          },
        },
      });
      if (actor.id === request.requestedBy)
        throw new RuleError("Another Plant Admin must review this request.");
      await transitionRtp(tx, row, actor.id, action);
      const status = action === "approve" ? "APPROVED" : "REJECTED";
      const changes =
        await tx.$executeRaw`UPDATE rtp_request SET status=${status},decided_by=${actor.id}::uuid,decided_at=CURRENT_TIMESTAMP,decision_notes=${cmd.notes || null} WHERE id=${requestId}::uuid AND status='PENDING'`;
      requireAccess(changes === 1);
    }
    await workflowAudit(tx, {
      data: {
        actorId: actor.id,
        complaintId: id,
        plantId,
        action: "rtp." + action,
      },
    });
    return { id, requestId, action };
  });
}
