import "server-only";
import { administrator } from "@/features/auth/server/service";
import { transaction } from "@/features/auth/server/repository";
import { RuleError } from "../admin/schemas";
import { checkReferences } from "../admin/contact-checks";
import { dealerCommand } from "./schemas";
export function changeDealer(token: string, input: unknown) {
  return transaction(async (tx) => {
    const actor = await administrator(token, tx);
    const command = dealerCommand.parse(input);
    const select = { id: true, plantId: true } as const;
    let record;
    let event: string = command.action;
    if (command.action === "save") {
      const { id, code, action, ...fields } = command;
      await checkReferences(tx, fields.stateId, [fields.plantId]);
      if (id) {
        const old = await tx.dealer.findUniqueOrThrow({
          where: { id },
          select: { code: true, plantId: true },
        });
        if (old.code !== code)
          throw new RuleError("Dealer codes cannot change.");
        if (old.plantId !== fields.plantId)
          await tx.auditEvent.create({
            data: {
              dealerId: id,
              actorId: actor.id,
              plantId: old.plantId,
              action: "dealer.unroute",
            },
            select: { id: true },
          });
        record = await tx.dealer.update({
          where: { id },
          data: fields,
          select,
        });
      } else
        record = await tx.dealer.create({ data: { ...fields, code }, select });
      event = id ? action : "create";
    } else {
      const active = command.action === "activate";
      const current = await tx.dealer.findUniqueOrThrow({
        where: { id: command.id },
        select: { stateId: true, plantId: true },
      });
      if (active) await checkReferences(tx, current.stateId, [current.plantId]);
      record = await tx.dealer.update({
        where: { id: command.id, active: !active },
        data: { active },
        select,
      });
    }
    await tx.auditEvent.create({
      data: {
        actorId: actor.id,
        dealerId: record.id,
        plantId: record.plantId,
        action: "dealer." + event,
      },
      select: { id: true },
    });
    return record.id;
  });
}
