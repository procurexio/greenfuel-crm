import "server-only";
import { administrator } from "@/features/auth/server/service";
import { transaction, audit } from "@/features/auth/server/repository";
import { plantCommand } from "./schemas";
import { plantRecords, hasDependencies } from "./repository";
import { RuleError } from "@/features/admin/schemas";
export function plants(token: string, input: unknown) {
  return transaction(async (tx) => {
    await administrator(token, tx);
    return plantRecords(tx, input);
  });
}
export function changePlant(token: string, input: unknown) {
  return transaction(async (tx) => {
    const actor = await administrator(token, tx);
    const data = plantCommand.parse(input);
    let id: string;
    if (data.kind === "create") {
      id = (
        await tx.plant.create({
          data: { code: data.code, name: data.name, active: true },
          select: { id: true },
        })
      ).id;
    } else {
      id = data.id;
      if (data.kind === "deactivate" && (await hasDependencies(tx, id)))
        throw new RuleError(
          "Close open complaints, move the employees, customers and dealers to another plant, and wait for pending emails first.",
        );
      await tx.plant.update({
        where: {
          id,
          ...(data.kind !== "edit" && { active: data.kind === "deactivate" }),
        },
        data:
          data.kind === "edit"
            ? { code: data.code, name: data.name }
            : { active: data.kind === "activate" },
        select: { id: true },
      });
    }
    await audit(tx, "plant." + data.kind, actor.id, undefined, id);
    return id;
  });
}
