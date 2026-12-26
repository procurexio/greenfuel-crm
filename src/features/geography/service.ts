import "server-only";
import { RuleError } from "../admin/schemas";
import { administrator } from "@/features/auth/server/service";
import { transaction } from "@/features/auth/server/repository";
import { records } from "./repository";
import { geographicCommand, geography, type Geography } from "./schemas";
export function places(token: string, type: Geography, input: unknown) {
  return transaction(async (tx) => {
    await administrator(token, tx);
    return records(tx, geography.parse(type), input);
  });
}
export function changePlace(token: string, type: Geography, input: unknown) {
  return transaction(async (tx) => {
    const actor = await administrator(token, tx);
    geography.parse(type);
    const command = geographicCommand.parse(input);
    const select = { id: true } as const;
    let id: string;
    if (command.kind === "create") {
      const args = {
        data: { name: command.name, code: command.code, active: true },
        select,
      };
      id = (
        type === "state"
          ? await tx.state.create(args)
          : await tx.zone.create(args)
      ).id;
    } else {
      id = command.id;
      if (
        type === "state" &&
        command.kind === "deactivate" &&
        (await tx.state.findFirst({
          where: {
            id,
            OR: [
              { customers: { some: { active: true } } },
              { dealers: { some: { active: true } } },
            ],
          },
          select,
        }))
      )
        throw new RuleError("Reassign active customers and dealers first.");
      const args = {
        where: {
          id,
          active:
            command.kind === "edit" ? undefined : command.kind === "deactivate",
        },
        data:
          command.kind === "edit"
            ? { name: command.name }
            : { active: command.kind === "activate" },
        select,
      };
      if (type === "state") await tx.state.update(args);
      else await tx.zone.update(args);
    }
    await tx.auditEvent.create({
      data: {
        actorId: actor.id,
        action: type + "." + command.kind,
        ...(type === "state" ? { stateId: id } : { zoneId: id }),
      },
      select,
    });
    return id;
  });
}
