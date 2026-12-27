import { workflowAudit } from "../notifications/server/routing";
import "server-only";
import { z } from "zod";
import { directoryActor } from "../auth/server/service";
import { transaction } from "../auth/server/repository";
import { requireAccess } from "../auth/server/policy";
import { saveCustomerInTransaction } from "../customers/service";
import { saveUnitInTransaction } from "../product-units/service";
import { serial } from "../product-units/schemas";
const command = z.object({
  id: z.uuid(),
  version: z.coerce.number().int().positive(),
  step: z.enum(["customer", "create", "unit", "register", "catalog"]),
  verified: z.literal("yes"),
});
export function verifyIntake(token: string, input: Record<string, unknown>) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "complaints.read", tx);
    requireAccess(!scope.global);
    const { id, version, step } = command.parse(input);
    const c = await tx.complaint.findFirstOrThrow({
      where: {
        id,
        version,
        creatorId: null,
        status: { in: ["NEW", "FOLLOW_UP"] },
        plantId: { in: scope.ids },
        plant: { active: true },
        unitId: null,
      },
      include: { customer: true },
    });
    const observation =
      c.status === "FOLLOW_UP"
        ? await tx.fieldVisit.findFirstOrThrow({
            where: {
              assignment: { complaintId: id },
              kind: "report",
              inspected: true,
              outcome: "FOLLOW_UP",
              observedSerial: { not: null },
            },
            orderBy: { version: "desc" },
          })
        : null;
    if (observation) requireAccess(c.customerId && !c.reportedSerial);
    const plantId = c.plantId;
    const where = { id, version };
    const bump = { version: { increment: 1 } };
    if (step === "customer" || step === "create") {
      requireAccess(!c.customerId);
      const d = c.details as Record<string, string>;
      const customerId =
        step === "create"
          ? await saveCustomerInTransaction(tx, token, {
              action: "save",
              name: input.name,
              kind: input.kind,
              phone: d.phone ?? "",
              email: d.email ?? "",
              address: d.address,
              city: d.city,
              postalCode: d.postalCode,
              plants: [plantId],
              confirmed: input.confirmed,
            })
          : (
              await tx.customer.findFirstOrThrow({
                where: {
                  code: z.string().trim().toUpperCase().parse(input.code),
                  active: true,
                  links: { some: { plantId, active: true } },
                },
              })
            ).id;
      await tx.complaint.update({ where, data: { ...bump, customerId } });
    } else if (step === "catalog") {
      requireAccess(!c.modelId && !c.catalogRequest);
      await tx.complaint.update({
        where,
        data: {
          ...bump,
          catalogRequest: z.string().trim().min(1).max(500).parse(input.note),
        },
      });
    } else {
      requireAccess(c.customer && c.customerId);
      await tx.customer.findFirstOrThrow({
        where: {
          id: c.customerId,
          active: true,
          links: { some: { plantId, active: true } },
        },
      });
      const key = serial.parse(input.serial);
      if (observation)
        requireAccess(key === serial.parse(observation.observedSerial));
      if (step === "register") {
        const model = await tx.productModel.findFirstOrThrow({
          where: {
            active: true,
            code: z.string().trim().toUpperCase().parse(input.code),
          },
        });
        requireAccess(!c.modelId || model.id === c.modelId);
        await saveUnitInTransaction(tx, token, {
          kind: "register",
          plantId,
          modelId: model.id,
          serialDisplay: key,
          customerCode: c.customer.code,
          dealerCode: c.dealerCode,
        });
      }
      const unit = await tx.productUnit.findFirstOrThrow({
        where: { plantId, serialCanonical: key, model: { active: true } },
      });
      requireAccess(
        (!unit.customerId || unit.customerId === c.customerId) &&
          (!unit.dealerId || unit.dealerId === c.dealerId) &&
          (!c.modelId || unit.modelId === c.modelId),
      );
      await tx.complaint.update({
        where,
        data: {
          ...bump,
          unitId: unit.id,
          modelId: unit.modelId,
          identification: "Linked",
          reportedSerial: key,
        },
      });
    }
    await workflowAudit(tx, {
      data: {
        actorId: actor.id,
        complaintId: id,
        plantId,
        action: "dealer.verify." + step,
      },
    });
    return id;
  });
}
