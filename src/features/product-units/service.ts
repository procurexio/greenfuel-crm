import "server-only";
import { transaction } from "@/features/auth/server/repository";
import { directoryActor } from "@/features/auth/server/service";
import { requireAccess, permits } from "@/features/auth/server/policy";
import { RuleError } from "@/features/admin/schemas";
import { registry, registrationRefs } from "./repository";
import { unitCommand, unitFilters, serial } from "./schemas";
export function units(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { scope } = await directoryActor(token, "units.read", tx);
    const filters = unitFilters.parse(input);
    requireAccess(!filters.new || !scope.global);
    return registry(tx, filters, scope);
  });
}
import type { Transaction } from "@/features/auth/server/repository";
export function changeUnit(token: string, input: unknown) {
  return transaction((tx) => saveUnitInTransaction(tx, token, input));
}
export async function saveUnitInTransaction(
  tx: Transaction,
  token: string,
  input: unknown,
) {
  const { actor, scope } = await directoryActor(token, "units.manage", tx);
  requireAccess(!scope.global);
  const cmd = unitCommand.parse(input);
  const select = { id: true, plantId: true } as const;
  const fields = {
    invoiceRef: cmd.invoiceRef,
    purchaseDate: cmd.purchaseDate,
    remarks: cmd.remarks,
  };
  let unit;
  if (cmd.kind === "register") {
    const { plantId, modelId, serialDisplay, customerCode, dealerCode } = cmd;
    requireAccess(permits(actor, "units.manage", { plantId }));
    const serialCanonical = serial.parse(serialDisplay);
    const links = await registrationRefs(
      tx,
      plantId,
      modelId,
      customerCode,
      dealerCode,
    );
    if (!links)
      throw new RuleError(
        "Check the active model and plant, customer reference and dealer code for this plant.",
      );
    unit = await tx.productUnit.create({
      select,
      data: {
        ...fields,
        ...links,
        serialDisplay,
        serialCanonical,
        plantId,
        modelId,
      },
    });
  } else {
    const existing = await tx.productUnit.findFirst({
      where: { id: cmd.id, plantId: { in: scope.ids } },
      select,
    });
    requireAccess(existing);
    unit = await tx.productUnit.update({
      where: { id: existing.id, plantId: existing.plantId },
      data: fields,
      select,
    });
  }
  await tx.auditEvent.create({
    data: {
      unitId: unit.id,
      plantId: unit.plantId,
      actorId: actor.id,
      action: "unit." + cmd.kind,
    },
    select: { id: true },
  });
  return unit.id;
}
