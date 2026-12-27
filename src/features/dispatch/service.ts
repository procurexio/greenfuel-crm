import { workflowAudit } from "../notifications/server/routing";
import "server-only";
import { transaction } from "../auth/server/repository";
import { permits, requireAccess } from "../auth/server/policy";
import { operator } from "../plant-receipts/repository";
import { localDay } from "../plant-receipts/service";
import { transitionDispatch } from "../complaints/workflow";
import { pending } from "../field-visits/schemas";
import { serial } from "../product-units/schemas";
import { RuleError } from "../admin/schemas";
import {
  destination,
  source,
  matches,
  courier,
  latestPass,
  shipping,
} from "./schemas";
export function recordShipping(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, global, ids } = await operator(tx, token, true);
    requireAccess(!global);
    const data = shipping.parse(input);
    const { requestId, version, kind, remarks } = data;
    const r = await tx.rtpRequest.findFirstOrThrow({
      where: {
        id: requestId,
        status: "APPROVED",
        complaint: {
          version,
          status: "READY_DISPATCH",
          identification: "Linked",
          plantId: { in: ids },
          plant: { active: true },
          assignments: {
            none: { visits: { some: { verification: { in: pending } } } },
          },
        },
      },
      include: {
        complaint: {
          include: { unit: { include: { model: true } }, plant: true },
        },
        movements: {
          include: { repairs: { orderBy: { version: "desc" }, take: 3 } },
        },
        challan: { include: { plan: { include: { dispatch: true } } } },
      },
    });
    const c = r.complaint,
      unit = c.unit,
      plantId = c.plantId;
    requireAccess(permits(actor, "dispatch.record", { plantId }));
    const gate = r.movements.find((m) => m.kind === "gate"),
      grn = r.movements.find((m) => m.kind === "grn"),
      job = r.movements.find((m) => m.kind === "handover");
    requireAccess(
      unit &&
        unit.plantId === plantId &&
        gate?.verification === "Matched" &&
        gate.serial &&
        serial.parse(gate.serial) === unit.serialCanonical &&
        grn?.reference &&
        job?.occurredAt &&
        gate.version < grn.version &&
        grn.version < job.version &&
        latestPass(job.repairs),
    );
    const [ready, pass] = job.repairs;
    const dc = r.challan,
      plan = dc?.plan;
    const current = source(c.customerName, c.details, c.original);
    const [{ now }] = await tx.$queryRaw<
      { now: Date }[]
    >`SELECT clock_timestamp() AS now`;
    const common = { actorId: actor.id, remarks };
    if (data.kind === "dc") {
      const snapshot = destination.parse(data);
      if (dc || !matches(snapshot, current))
        throw new RuleError(
          "Check the existing challan and original recipient details.",
        );
      const issued = new Date(data.issued);
      if (issued < ready.actual || data.issued > localDay(now))
        throw new RuleError(
          "Check the challan date against readiness and today.",
        );
      await tx.challan.create({
        data: {
          ...common,
          requestId,
          plantId,
          plantName: c.plant.name,
          unitId: unit.id,
          serial: unit.serialCanonical,
          model: unit.model.name,
          qcId: pass.id,
          number: data.number,
          issued,
          reason: data.reason,
          destination: snapshot,
        },
      });
    } else {
      requireAccess(
        dc &&
          dc.qcId === pass.id &&
          dc.plantId === plantId &&
          dc.unitId === unit.id &&
          dc.serial === unit.serialCanonical &&
          matches(destination.parse(dc.destination), current) &&
          !plan?.dispatch,
      );
      if (data.kind === "prepare") {
        requireAccess(!plan);
        const proposed = new Date(data.proposed);
        if (
          proposed < dc.issued ||
          (data.expected && data.expected < data.proposed)
        )
          throw new RuleError(
            "Check proposed dispatch and expected delivery dates.",
          );
        await tx.dispatchPlan.create({
          data: {
            ...common,
            ...courier.parse(data),
            challanId: dc.id,
            packaging: data.packaging,
            accessories: data.accessories,
            proposed,
            expected: data.expected ? new Date(data.expected) : null,
          },
        });
      } else {
        requireAccess(plan && courier.safeParse(plan).success);
        if (data.serial !== unit.serialCanonical)
          throw new RuleError(
            "The physical serial does not match this repair.",
          );
        const dispatchedAt = new Date(data.actual);
        if (
          dispatchedAt > now ||
          dispatchedAt.getTime() + 59999 < plan.recordedAt.getTime() ||
          new Date(data.actual.slice(0, 10)) < dc.issued
        )
          throw new RuleError(
            "Check the actual time against preparation and the current time.",
          );
        await tx.dispatch.create({
          data: { ...common, planId: plan.id, dispatchedAt },
        });
      }
    }
    await transitionDispatch(tx, c, actor.id, kind === "dispatch");
    await workflowAudit(tx, {
      data: {
        actorId: actor.id,
        plantId,
        complaintId: c.id,
        action: "shipping." + kind,
      },
    });
    return requestId;
  });
}
