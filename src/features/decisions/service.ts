import "server-only";
import { workflowAudit } from "../notifications/server/routing";
import { transaction, type Transaction } from "../auth/server/repository";
import { directoryActor } from "../auth/server/service";
import { permits, requireAccess } from "../auth/server/policy";
import { operator } from "../plant-receipts/repository";
import { RuleError } from "../admin/schemas";
import { serial } from "../product-units/schemas";
import { saveUnitInTransaction } from "../product-units/service";
import { transitionDecision } from "../complaints/workflow";
import { identityStates } from "../complaints/identity";
import { identities } from "../complaints/identity-repository";
import { decision, problem } from "./schemas";
type Target = { id: string; plantId: string; version: number };
async function record(
  tx: Transaction,
  c: Target,
  actorId: string,
  kind: string,
  reason: string,
  unit?: { unitId: string; previousSerial: string | null },
) {
  await tx.complaintDecision.create({
    data: {
      ...unit,
      complaintId: c.id,
      actorId,
      kind,
      reason,
      version: c.version + 1,
    },
  });
  await workflowAudit(tx, {
    data: {
      actorId,
      plantId: c.plantId,
      complaintId: c.id,
      action: "decision." + kind,
    },
  });
}
export function decide(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "complaints.read", tx);
    requireAccess(!scope.global);
    const cmd = decision.parse(input);
    const { id, version, reason } = cmd;
    const c = await tx.complaint.findFirstOrThrow({
      where: {
        id,
        version,
        plantId: { in: scope.ids },
        plant: { active: true },
      },
      include: { customer: { select: { code: true } } },
    });
    const { plantId } = c;
    requireAccess(permits(actor, "complaints.assign", { plantId }));
    if (cmd.action === "confirm" || cmd.action === "link") {
      const known = (await identities(tx, [id])).get(id)!;
      if (cmd.action === "confirm") {
        if (
          !c.unitId ||
          !known.open.length ||
          !identityStates.includes(c.status)
        )
          throw new RuleError("There is no open serial check on this case.");
        await record(tx, c, actor.id, "serial.confirm", reason, {
          unitId: c.unitId,
          previousSerial: known.observed,
        });
        await tx.complaint.update({
          where: { id, version, status: c.status },
          data: { version: { increment: 1 } },
          select: { id: true },
        });
        return id;
      }
      // Unlinked dealer submissions keep their own verification path.
      requireAccess(c.customerId && c.customer && (c.creatorId || c.unitId));
      if (
        !(
          identityStates.includes(c.status) ||
          (c.status === "NEW" && !c.unitId)
        ) ||
        (c.unitId && !known.open.length)
      )
        throw new RuleError("The linked product is already confirmed.");
      const parsed = serial.safeParse(cmd.serial);
      if (!parsed.success) throw new RuleError("Enter a valid serial number.");
      const key = parsed.data;
      if (known.observed && serial.parse(known.observed) !== key)
        throw new RuleError(
          "The product inspected shows serial " +
            known.observed +
            ". Link that unit, or confirm the current one if it was misread.",
        );
      if (cmd.mode === "register") {
        if (!cmd.modelId)
          throw new RuleError("Choose the product model to register.");
        await saveUnitInTransaction(tx, token, {
          kind: "register",
          plantId,
          modelId: cmd.modelId,
          serialDisplay: key,
          customerCode: c.customer.code,
          dealerCode: c.dealerCode ?? undefined,
        });
      }
      const unit = await tx.productUnit.findFirst({
        where: { plantId, serialCanonical: key },
      });
      if (!unit)
        throw new RuleError(
          "This serial is not registered at your plant. Choose “Register this unit” instead.",
        );
      if (unit.customerId && unit.customerId !== c.customerId)
        throw new RuleError(
          "This serial is registered to another customer. Ask IT to review the ownership first.",
        );
      if (unit.id === c.unitId)
        throw new RuleError("This unit is already linked to the complaint.");
      await record(tx, c, actor.id, "serial.link", reason, {
        unitId: unit.id,
        previousSerial: c.reportedSerial,
      });
      await tx.complaint.update({
        where: { id, version, status: c.status },
        data: {
          unitId: unit.id,
          modelId: unit.modelId,
          identification: "Linked",
          reportedSerial: key,
          version: { increment: 1 },
        },
        select: { id: true },
      });
      return id;
    }
    const kind = (
      {
        repair: "review.repair",
        return: "review.return",
        again: "visit.again",
      } as const
    )[cmd.action];
    await transitionDecision(tx, c, actor.id, kind);
    await record(tx, c, actor.id, kind, reason);
    return id;
  });
}
// BRC reports a failed or delayed delivery. The shipment stays open for another attempt.
export function deliveryProblem(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, global, ids } = await operator(tx, token, true);
    requireAccess(!global);
    const { id, version, reason } = problem.parse(input);
    const sent = await tx.dispatch.findFirstOrThrow({
      where: {
        id,
        delivery: null,
        plan: {
          challan: {
            request: {
              complaint: {
                status: "DISPATCHED",
                version,
                plantId: { in: ids },
                plant: { active: true },
              },
            },
          },
        },
      },
      select: {
        plan: {
          select: {
            challan: {
              select: { request: { select: { id: true, complaint: true } } },
            },
          },
        },
      },
    });
    const { complaint: c, id: requestId } = sent.plan.challan.request;
    requireAccess(permits(actor, "delivery.record", { plantId: c.plantId }));
    await record(tx, c, actor.id, "delivery.problem", reason);
    await tx.complaint.update({
      where: { id: c.id, version, status: c.status },
      data: { version: { increment: 1 } },
      select: { id: true },
    });
    return requestId;
  });
}
