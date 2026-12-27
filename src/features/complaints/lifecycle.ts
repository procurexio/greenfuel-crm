import { workflowAudit } from "../notifications/server/routing";
import { endOnClosure } from "../sla/service";
import "server-only";
import { z } from "zod";
import { transaction } from "../auth/server/repository";
import { permits, requireAccess } from "../auth/server/policy";
import { directoryActor } from "../auth/server/service";
import { operator } from "../plant-receipts/repository";
import { localDay } from "../plant-receipts/service";
import { RuleError } from "../admin/schemas";
import { ageBand } from "./schemas";
import { transitionLifecycle } from "./workflow";
import { evidence, resolution } from "./resolution";
const required = z.string().trim().min(1).max(1000);
const optional = z.string().trim().max(1000).default("");
const base = { id: z.uuid(), version: z.coerce.number().int().positive() };
export function deliver(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, global, ids } = await operator(tx, token, true);
    requireAccess(!global);
    const { id, version, delivered, ...fields } = z
      .object({
        ...base,
        delivered: z.iso.date(),
        source: required,
        recipient: optional,
        acknowledgment: optional,
        remarks: optional,
      })
      .parse(input);
    const dispatch = await tx.dispatch.findFirstOrThrow({
      where: {
        id,
        delivery: null,
        plan: {
          challan: {
            request: {
              status: "APPROVED",
              complaint: {
                status: "DISPATCHED",
                plantId: { in: ids },
                version,
                plant: { active: true },
              },
            },
          },
        },
      },
      include: {
        plan: {
          include: {
            challan: { include: { request: { include: { complaint: true } } } },
          },
        },
      },
    });
    const dc = dispatch.plan.challan,
      c = dc.request.complaint,
      plantId = c.plantId;
    requireAccess(
      dc.plantId === plantId &&
        dc.unitId === c.unitId &&
        permits(actor, "delivery.record", { plantId }),
    );
    const [{ now }] = await tx.$queryRaw<
      { now: Date }[]
    >`SELECT clock_timestamp() AS now`;
    if (
      delivered < localDay(dispatch.dispatchedAt) ||
      delivered > localDay(now)
    )
      throw new RuleError("Delivery must be between dispatch and today.");
    await tx.delivery.create({
      data: {
        ...fields,
        dispatchId: id,
        actorId: actor.id,
        delivered: new Date(delivered),
      },
    });
    await transitionLifecycle(tx, c, actor.id, "DELIVERED");
    await workflowAudit(tx, {
      data: {
        actorId: actor.id,
        plantId,
        complaintId: c.id,
        action: "delivery.confirm",
      },
    });
    return dc.requestId;
  });
}
export function review(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "complaints.read", tx);
    const { id, version, action, reason, remarks } = z
      .object({
        ...base,
        action: z.enum(["close", "reopen"]),
        reason: required,
        remarks: optional,
      })
      .parse(input);
    requireAccess(!scope.global);
    const c = await tx.complaint.findFirstOrThrow({
      where: {
        id,
        version,
        plantId: { in: scope.ids },
        plant: { active: true },
      },
      include: evidence,
    });
    const reopened = action === "reopen",
      plantId = c.plantId,
      prior = c.closures[0];
    requireAccess(
      permits(actor, reopened ? "complaints.reopen" : "complaints.close", {
        plantId,
      }),
    );
    const stage = reopened ? prior?.stage : c.status;
    if (reopened)
      requireAccess(
        c.status === "CLOSED" &&
          prior &&
          !prior.reopened &&
          prior.version === version,
      );
    const resolved = reopened ? prior.resolved : resolution(c);
    if (!resolved || !stage || (!reopened && !remarks))
      throw new RuleError("Check resolution evidence and closure remarks.");
    const [{ now }] = await tx.$queryRaw<
      { now: Date }[]
    >`SELECT CURRENT_TIMESTAMP AS now`;
    await transitionLifecycle(tx, c, actor.id, reopened ? stage : "CLOSED");
    if (!reopened) await endOnClosure(tx, c, actor.id);
    await tx.closureEvent.create({
      data: {
        complaintId: id,
        actorId: actor.id,
        stage,
        reopened,
        version: version + 1,
        reason,
        remarks,
        resolved,
        ...(!reopened && ageBand(c.registeredAt, now.getTime())),
      },
    });
    await workflowAudit(tx, {
      data: {
        actorId: actor.id,
        plantId,
        complaintId: id,
        action: "complaint." + action,
      },
    });
    return id;
  });
}
