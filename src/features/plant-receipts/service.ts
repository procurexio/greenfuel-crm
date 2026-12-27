import { workflowAudit } from "../notifications/server/routing";
import "server-only";
import { randomUUID } from "node:crypto";
import { transaction } from "../auth/server/repository";
import { permits, requireAccess } from "../auth/server/policy";
import { transitionReturn } from "../complaints/workflow";
import { RuleError } from "../admin/schemas";
import { verification, pending } from "../field-visits/schemas";
import { serial } from "../product-units/schemas";
import { command, options } from "./schemas";
import { operator, employeeWhere } from "./repository";
export function recordReturn(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, ids, global } = await operator(tx, token, false);
    requireAccess(!global);
    const data = command.parse(input);
    const { requestId, version, kind, ...details } = data;
    const r = await tx.rtpRequest.findFirstOrThrow({
      where: {
        id: requestId,
        status: "APPROVED",
        complaint: { version, plantId: { in: ids }, plant: { active: true } },
      },
      include: {
        complaint: {
          include: { unit: true, model: { select: { name: true } } },
        },
        visit: true,
        movements: { orderBy: { version: "desc" } },
      },
    });
    const c = r.complaint,
      plantId = c.plantId;
    requireAccess(
      permits(
        actor,
        kind === "handover"
          ? "handover.record"
          : kind === "gate" || kind === "grn"
            ? "receipt.record"
            : "pickup.record",
        { plantId },
      ),
    );
    const gate = r.movements.find((m) => m.kind === "gate"),
      grn = r.movements.find((m) => m.kind === "grn"),
      pickup = r.movements.find((m) => m.kind === "pickup");
    const latest = r.movements[0];
    requireAccess(
      options(
        c.status,
        !!gate,
        !!grn,
        gate?.verification === "Matched",
      ).includes(kind),
    );
    const mode = data.kind === "plan" ? data.mode : latest?.mode;
    requireAccess(mode && (!latest || mode === latest.mode));
    const employeeId = ("employeeId" in data && data.employeeId) || null;
    if (employeeId) {
      requireAccess(kind !== "handover" || actor.id !== employeeId);
      await tx.appUser.findFirstOrThrow({
        where: {
          id: employeeId,
          ...employeeWhere(plantId, kind === "handover"),
        },
        select: { id: true },
      });
    }
    const occurredAt =
      "actual" in data
        ? new Date(data.actual)
        : data.kind === "grn"
          ? new Date(data.date + "T00:00")
          : null;
    if (occurredAt) {
      // Use the same clock as the RTP decision and event history.
      const [clock] = await tx.$queryRaw<
        { now: Date }[]
      >`SELECT clock_timestamp() AS now`;
      const previous =
        r.movements.find((m) => m.occurredAt)?.occurredAt ?? r.decidedAt!;
      if (
        occurredAt.getTime() > clock.now.getTime() ||
        (data.kind === "grn"
          ? data.date < localDay(gate!.occurredAt!)
          : occurredAt.getTime() + 59999 <
            Math.max(previous.getTime(), gate?.occurredAt?.getTime() ?? 0))
      )
        throw new RuleError(
          "Check the actual date against the previous step and current time.",
        );
    }
    const reference =
      data.kind === "grn"
        ? data.reference
        : kind === "gate" || kind === "handover"
          ? (kind === "gate" ? "GATE-" : "BRC-") +
            randomUUID().slice(0, 18).toUpperCase()
          : null;
    const observed =
      "serial" in data ? data.serial || null : (gate?.serial ?? null);
    let check: string | null = null;
    if (kind === "gate") {
      Object.assign(details, { model: c.model?.name ?? c.reportedModel });
      requireAccess(!c.unit || c.unit.plantId === plantId);
      check = verification(
        observed,
        c.reportedSerial,
        c.unit?.serialCanonical ?? null,
      );
      if (observed) {
        const key = serial.parse(observed);
        if (
          [r.visit.observedSerial, pickup?.serial].some(
            (v) => v && serial.parse(v) !== key,
          )
        )
          check = "Mismatch";
        if (
          check === "Matched" &&
          (c.identification !== "Linked" ||
            (await tx.fieldVisit.findFirst({
              where: {
                assignment: { complaintId: c.id },
                verification: { in: pending },
              },
              select: { id: true },
            })))
        )
          check = "Pending review";
        if (
          check !== "Matched" &&
          !(await tx.productUnit.findFirst({
            where: { plantId, serialCanonical: key },
            select: { id: true },
          }))
        )
          check += " · No registration at this plant";
      }
    }
    if (kind === "grn")
      Object.assign(details, {
        quantity: 1,
        condition: (gate!.details as Record<string, string>).condition,
        gate: gate!.reference,
      });
    if (kind === "handover")
      Object.assign(details, { gate: gate!.reference, grn: grn!.reference });
    await transitionReturn(tx, c, actor.id, kind, mode);
    await tx.returnEvent.create({
      data: {
        requestId,
        version: version + 1,
        actorId: actor.id,
        employeeId,
        kind,
        mode,
        occurredAt,
        reference,
        serial: observed,
        verification: check,
        details,
      },
    });
    await workflowAudit(tx, {
      data: {
        actorId: actor.id,
        plantId,
        complaintId: c.id,
        action: "return." + kind,
      },
    });
    return requestId;
  });
}
export function localDay(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
