import "server-only";
import { randomUUID } from "node:crypto";
import { administrator } from "@/features/auth/server/service";
import { transaction } from "@/features/auth/server/repository";
import { RuleError } from "../admin/schemas";
import { checkReferences } from "../admin/contact-checks";
import { customerCommand } from "./schemas";
export function changeCustomer(token: string, input: unknown) {
  return transaction(async (tx) => {
    const actor = await administrator(token, tx);
    const command = customerCommand.parse(input);
    const select = { id: true } as const;
    const customerId = command.id ?? randomUUID();
    const event = async (action: string, plantId?: string) =>
      tx.auditEvent.create({
        data: {
          customerId,
          actorId: actor.id,
          action: "customer." + action,
          plantId,
        },
        select,
      });
    if (command.action !== "save") {
      const active = command.action === "activate";
      const current = await tx.customer.findUniqueOrThrow({
        where: { id: customerId },
        select: {
          stateId: true,
          links: { where: { active: true }, select: { plantId: true } },
        },
      });
      if (active)
        await checkReferences(
          tx,
          current.stateId,
          current.links.map((l) => l.plantId),
        );
      await tx.customer.update({
        where: { id: customerId, active: !active },
        data: { active },
        select,
      });
      await event(command.action);
      return customerId;
    }
    const { id, plants, confirmed, action, ...fields } = command;
    await checkReferences(tx, fields.stateId, plants);
    const OR = [
      ...(fields.phone ? [{ phone: fields.phone }] : []),
      ...(fields.email ? [{ email: fields.email }] : []),
    ];
    if (
      !confirmed &&
      OR.length &&
      (await tx.customer.findFirst({
        where: { OR, ...(id && { id: { not: id } }) },
        select,
      }))
    )
      throw new RuleError(
        "A customer already uses this phone or email. Check the shared contact box to save separately.",
      );
    const previous = id
      ? await tx.customerPlant.findMany({
          where: { customerId, active: true },
          select: { plantId: true },
        })
      : [];
    if (id) await tx.customer.update({ where: { id }, data: fields, select });
    else
      await tx.customer.create({
        data: {
          ...fields,
          id: customerId,
          code:
            "C-" + customerId.replaceAll("-", "").slice(0, 16).toUpperCase(),
        },
        select,
      });
    const old = new Set(previous.map((l) => l.plantId));
    for (const plantId of new Set([...old, ...plants])) {
      const active = plants.includes(plantId);
      if (old.has(plantId) === active) continue;
      await tx.customerPlant.upsert({
        where: { customerId_plantId: { customerId, plantId } },
        create: { customerId, plantId, active },
        update: { active },
        select: { plantId: true },
      });
      await event(active ? "link" : "unlink", plantId);
    }
    await event(id ? action : "create");
    return customerId;
  });
}
