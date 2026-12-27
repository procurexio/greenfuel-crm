import { workflowAudit } from "../notifications/server/routing";
import { assignedStates } from "../field-visits/schemas";
import "server-only";
import { complaintReference } from "./reference";
import { z } from "zod";
import { transaction } from "../auth/server/repository";
import { directoryActor } from "../auth/server/service";
import { requireAccess, permits } from "../auth/server/policy";
import { saveCustomerInTransaction } from "../customers/service";
import { saveUnitInTransaction } from "../product-units/service";
import { serial } from "../product-units/schemas";
import { RuleError } from "../admin/schemas";
import { details, intake, mutation, initialStatus } from "./schemas";
export function saveComplaint(token: string, input: Record<string, unknown>) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "complaints.read", tx);
    const actorId = actor.id;
    if (input.action !== "create") {
      const { id, version, action } = mutation.parse(input);
      const row = await tx.complaint.findFirstOrThrow({
        where: {
          id,
          version,
          status:
            action === "identify"
              ? { in: ["NEW", ...assignedStates] }
              : initialStatus(),
          ...(!scope.global && { plantId: { in: scope.ids } }),
        },
      });
      const where = { id, version, status: row.status };
      if (action === "identify") {
        requireAccess(
          scope.global &&
            permits(actor, "models.manage") &&
            row.identification === "Pending model",
        );
        const modelId = z.uuid().parse(input.modelId);
        await tx.productModel.findFirstOrThrow({
          where: { id: modelId, active: true },
        });
        await tx.complaint.update({
          where,
          data: {
            modelId,
            identification: row.reportedSerial
              ? "Pending verification"
              : "Pending serial",
            version: { increment: 1 },
          },
        });
      } else {
        requireAccess(
          !scope.global &&
            permits(actor, "complaints.create", { plantId: row.plantId }),
        );
        await tx.complaint.update({
          where,
          data: { details: details.parse(input), version: { increment: 1 } },
        });
      }
      await workflowAudit(tx, {
        data: {
          complaintId: id,
          actorId,
          plantId: row.plantId,
          action: "complaint." + action,
        },
      });
      return id;
    }
    const c = intake.parse(input);
    const { plantId, requestId, source } = c;
    requireAccess(
      !scope.global && permits(actor, "complaints.create", { plantId }),
    );
    const prior = await tx.complaint.findFirst({
      where: { requestId, plantId, creatorId: actorId },
    });
    if (prior) return prior.id;
    const d = details.parse(input);
    const active = true;
    await tx.plant.findFirstOrThrow({ where: { id: plantId, active } });
    const state = await tx.state.findFirstOrThrow({
      where: { id: c.stateId, active },
    });
    const zone = c.zoneId
      ? await tx.zone.findFirstOrThrow({ where: { id: c.zoneId, active } })
      : null;
    const dealer = c.dealerId
      ? await tx.dealer.findFirstOrThrow({
          where: { id: c.dealerId, plantId, active },
        })
      : null;
    const customerId =
      c.customerId === "new"
        ? await saveCustomerInTransaction(tx, token, {
            ...d,
            phone: d.phone ?? "",
            email: d.email ?? "",
            action: "save",
            plants: [plantId],
            name: c.name,
            kind: c.kind,
            stateId: c.stateId,
            confirmed: c.confirmed,
          })
        : c.customerId;
    const customer = await tx.customer.findFirstOrThrow({
      where: { id: customerId, active, links: { some: { plantId, active } } },
    });
    const previous = c.previous
      ? await tx.complaint.findFirstOrThrow({
          where: { reference: c.previous, plantId, customerId },
        })
      : null;
    let unitId: string | null = null;
    let modelId = c.modelId || null;
    if (c.mode === "existing") {
      const u = await tx.productUnit.findFirstOrThrow({
        where: {
          id: c.unitId,
          plantId,
          serialCanonical: serial.parse(c.serial),
        },
      });
      if (
        (u.customerId && u.customerId !== customerId) ||
        (dealer && u.dealerId && dealer.id !== u.dealerId)
      )
        throw new RuleError(
          "Check the initial associations or record pending identification.",
        );
      unitId = u.id;
      modelId = u.modelId;
      d.invoiceRef ||= u.invoiceRef ?? "";
      d.purchaseDate ||= u.purchaseDate?.toISOString().slice(0, 10) ?? "";
    }
    const model = modelId
      ? await tx.productModel.findFirstOrThrow({
          where: { id: modelId, ...((!unitId || previous) && { active }) },
        })
      : null;
    if (c.mode === "register")
      unitId = await saveUnitInTransaction(tx, token, {
        kind: "register",
        modelId,
        plantId,
        serialDisplay: c.serial,
        customerCode: customer.code,
        dealerCode: dealer?.code,
        invoiceRef: d.invoiceRef,
        purchaseDate: d.purchaseDate,
      });
    if (previous && input.fromHistory === "yes")
      requireAccess(
        previous.unitId &&
          previous.unitId === unitId &&
          previous.dealerId === (dealer?.id ?? null) &&
          previous.modelId === modelId &&
          previous.identification === "Linked" &&
          c.mode === "existing",
      );
    const reportedSerial = c.serial.trim() ? c.serial : null;
    const reportedModel = c.reportedModel.trim()
      ? c.reportedModel
      : (model?.name ?? "");
    const identification = unitId
      ? "Linked"
      : !model
        ? "Pending model"
        : reportedSerial
          ? "Pending verification"
          : "Pending serial";
    const status = initialStatus();
    const { id } = await tx.complaint.create({
      data: {
        reference: complaintReference(),
        requestId,
        plantId,
        source,
        status,
        creatorId: actorId,
        complaintDate: new Date(c.complaintDate),
        customerId,
        customerName: customer.name,
        dealerId: dealer?.id,
        dealerCode: dealer?.code,
        unitId,
        modelId,
        reportedModel,
        reportedSerial,
        identification,
        previousId: previous?.id,
        details: d,
        original: {
          ...d,
          state: state.name,
          stateId: state.id,
          zone: zone?.name ?? "",
          zoneId: zone?.id ?? "",
          modelCode: model?.code ?? "",
        },
      },
    });
    await tx.complaintStatusEvent.create({
      data: { complaintId: id, status, actorId },
    });
    await workflowAudit(tx, {
      data: { actorId, plantId, complaintId: id, action: "complaint.create" },
    });
    return id;
  });
}
