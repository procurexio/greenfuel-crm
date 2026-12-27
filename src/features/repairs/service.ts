import { workflowAudit } from "../notifications/server/routing";
import { localDay } from "../plant-receipts/service";
import "server-only";
import { transaction } from "../auth/server/repository";
import { permits, requireAccess } from "../auth/server/policy";
import { employeeWhere, operator } from "../plant-receipts/repository";
import { transitionRepair } from "../complaints/workflow";
import { RuleError } from "../admin/schemas";
import { command } from "./schemas";
import { serial } from "../product-units/schemas";
export function recordRepair(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, ids, global } = await operator(tx, token, true);
    requireAccess(!global);
    const data = command.parse(input);
    const { requestId, version, kind, actual, performerId, ...details } = data;
    const request = await tx.rtpRequest.findFirstOrThrow({
      where: {
        id: requestId,
        status: "APPROVED",
        complaint: {
          version,
          plantId: { in: ids },
          plant: { active: true },
          identification: "Linked",
        },
      },
      include: {
        complaint: { include: { unit: true } },
        movements: { include: { repairs: { orderBy: { version: "desc" } } } },
      },
    });
    const c = request.complaint,
      plantId = c.plantId;
    const qc = kind === "pass" || kind === "fail";
    requireAccess(
      permits(actor, "repair.record", { plantId }) &&
        (!qc || permits(actor, "qc.record", { plantId })) &&
        (!["part", "wait"].includes(kind) ||
          permits(actor, "spares.record", { plantId })),
    );
    const gate = request.movements.find((e) => e.kind === "gate"),
      grn = request.movements.find((e) => e.kind === "grn"),
      job = request.movements.find((e) => e.kind === "handover");
    requireAccess(
      gate?.verification === "Matched" &&
        gate.serial &&
        c.unit?.plantId === plantId &&
        serial.parse(gate.serial) === c.unit.serialCanonical &&
        grn?.reference &&
        job?.occurredAt &&
        gate.version < grn.version &&
        grn.version < job.version,
    );
    await tx.appUser.findFirstOrThrow({
      where: { id: performerId, ...employeeWhere(plantId, true) },
      select: { id: true },
    });
    const events = job.repairs,
      last = events[0];
    const sequence = (last?.version ?? 0) + 1;
    const [clock] = await tx.$queryRaw<
      { now: Date }[]
    >`SELECT clock_timestamp() AS now`;
    const earliest =
      last?.actual.toISOString().slice(0, 10) ??
      (job.details as { actual: string }).actual.slice(0, 10);
    if (
      actual < earliest ||
      actual > localDay(clock.now) ||
      (data.kind === "wait" && data.expected && data.expected < actual)
    )
      throw new RuleError(
        "Check the event date against the previous step, today and expected availability.",
      );
    const start = events.find((e) => e.kind === "start");
    const completion = events.find((e) => e.kind === "complete");
    const started = !!start && start.version > (completion?.version ?? 0);
    if (data.kind === "complete") {
      const used = events.some(
        (e) => e.kind === "part" && e.version > (start?.version ?? 0),
      );
      if (used !== (data.usage === "recorded"))
        throw new RuleError(
          "Confirm parts used against the recorded consumption for this cycle.",
        );
    }
    if (qc) requireAccess(last?.kind === "complete");
    if (kind === "ready")
      requireAccess(
        last?.kind === "pass" &&
          completion &&
          last.completionId === completion.id &&
          events[1]?.id === completion.id &&
          !started &&
          events.some((e) => e.kind === "diagnose"),
      );
    await transitionRepair(tx, c, actor.id, kind, started);
    const event = await tx.repairEvent.create({
      data: {
        jobId: job.id,
        version: sequence,
        actorId: actor.id,
        performerId,
        kind,
        actual: new Date(actual),
        completionId: qc ? last.id : null,
        quantity: "quantity" in data ? data.quantity : null,
        details: Object.fromEntries(
          Object.entries(details).filter(([k]) => k !== "quantity"),
        ),
      },
    });
    await workflowAudit(tx, {
      data: {
        actorId: actor.id,
        plantId,
        complaintId: c.id,
        action: "repair." + event.kind,
      },
    });
    return requestId;
  });
}
