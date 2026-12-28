import "server-only";
import { requireAccess } from "@/features/auth/server/policy";
import { directoryActor } from "@/features/auth/server/service";
import { transaction } from "@/features/auth/server/repository";
import { RuleError } from "../admin/schemas";
import { checkReferences } from "../admin/contact-checks";
import { dealerCommand } from "./schemas";
export function changeDealer(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "dealers.manage", tx);
    const command = dealerCommand.parse(input);
    if (!scope.global) {
      if (command.action === "save")
        requireAccess(scope.ids.includes(command.plantId));
      if (command.id) {
        const route = await tx.dealer.findFirst({
          where: { id: command.id, plantId: { in: scope.ids } },
          select: { plantId: true },
        });
        requireAccess(
          route &&
            (command.action !== "save" || command.plantId === route.plantId),
        );
      }
    }
    const select = { id: true, plantId: true } as const;
    let record;
    let event: string = command.action;
    if (command.action === "save") {
      const { id, code, action, confirmed, ...fields } = command;
      await checkReferences(tx, fields.stateId, [fields.plantId]);
      const same = [
        ...(fields.phone ? [{ phone: fields.phone }] : []),
        ...(fields.email ? [{ email: fields.email }] : []),
      ];
      if (
        !confirmed &&
        same.length &&
        (await tx.dealer.findFirst({
          where: {
            OR: same,
            id: { not: id },
            ...(!scope.global && { plantId: { in: scope.ids } }),
          },
          select,
        }))
      )
        throw new RuleError(
          "Another dealer already uses this phone or email. Check whether the dealer exists. If this is a separate one, tick the box about it.",
        );
      if (id) {
        const old = await tx.dealer.findUniqueOrThrow({
          where: { id },
          select: { code: true, plantId: true },
        });
        if (old.code !== code)
          throw new RuleError("Dealer codes cannot change.");
        if (old.plantId !== fields.plantId) {
          await tx.dealerToken.updateMany({
            where: { dealerId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
          await tx.auditEvent.create({
            data: {
              dealerId: id,
              actorId: actor.id,
              plantId: old.plantId,
              action: "dealer.unroute",
            },
            select: { id: true },
          });
        }
        record = await tx.dealer.update({
          where: { id },
          data: {
            ...fields,
            ...(old.plantId !== fields.plantId && { publicEnabled: false }),
          },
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
