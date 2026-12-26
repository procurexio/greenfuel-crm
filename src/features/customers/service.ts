import "server-only";
import { randomUUID } from "node:crypto";
import { requireAccess } from "@/features/auth/server/policy";
import { directoryActor } from "@/features/auth/server/service";
import { transaction } from "@/features/auth/server/repository";
import { RuleError } from "../admin/schemas";
import { checkReferences } from "../admin/contact-checks";
import { customerCommand } from "./schemas";
export function changeCustomer(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(
      token,
      "customers.manage",
      tx,
    );
    const command = customerCommand.parse(input);
    const select = { id: true } as const;
    const customerId = command.id ?? randomUUID();
    const previous = command.id
      ? await tx.customerPlant.findMany({
          where: { customerId, active: true },
          select: { plantId: true },
        })
      : [];
    const old = new Set(previous.map((l) => l.plantId));
    const own = (id: string) => scope.ids.includes(id);
    if (!scope.global) {
      if (command.id) requireAccess(previous.some((l) => own(l.plantId)));
      if (command.action === "save" || command.action === "links")
        requireAccess(command.plants.every(own));
      if (command.action !== "links" && command.id)
        requireAccess(old.size === 1);
      if (command.action === "save")
        requireAccess(
          command.plants.length > 0 &&
            (!command.id ||
              previous.every((l) => command.plants.includes(l.plantId))),
        );
    }
    const localPlant = scope.global
      ? undefined
      : (previous[0]?.plantId ??
        (command.action === "save" ? command.plants[0] : undefined));
    const event = async (action: string, plantId?: string) =>
      tx.auditEvent.create({
        data: {
          customerId,
          actorId: actor.id,
          action: "customer." + action,
          plantId: plantId ?? localPlant,
        },
        select,
      });
    if (command.action === "links") {
      requireAccess(!scope.global && old.size > 1);
      const retained = [...old].filter((id) => !own(id));
      const next = new Set([...retained, ...command.plants]);
      requireAccess(next.size > 0);
      await checkReferences(tx, null, command.plants);
      await updateLinks(next);
      return command.plants.length ? customerId : "";
    }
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
        where: {
          OR,
          ...(!scope.global && {
            links: { some: { active: true, plantId: { in: scope.ids } } },
          }),
          ...(id && { id: { not: id } }),
        },
        select,
      }))
    )
      throw new RuleError(
        "A customer already uses this phone or email. Check the shared contact box to save separately.",
      );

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
    await updateLinks(new Set(plants));
    async function updateLinks(next: Set<string>) {
      for (const plantId of new Set([...old, ...next])) {
        const active = next.has(plantId);
        if (old.has(plantId) === active) continue;
        await tx.customerPlant.upsert({
          where: { customerId_plantId: { customerId, plantId } },
          create: { customerId, plantId, active },
          update: { active },
          select: { plantId: true },
        });
        await event(active ? "link" : "unlink", plantId);
      }
    }
    await event(id ? action : "create");
    return customerId;
  });
}
