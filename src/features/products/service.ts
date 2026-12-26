import "server-only";
import { directoryActor } from "@/features/auth/server/service";
import { transaction } from "@/features/auth/server/repository";
import { permits, requireAccess } from "@/features/auth/server/policy";
import { catalog, persistModel } from "./repository";
import { modelFilters, modelCommand } from "./schemas";
export function productModels(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor } = await directoryActor(token, "models.read", tx);
    const manage = permits(actor, "models.manage");
    const filters = modelFilters.parse(input);
    requireAccess(!filters.new || manage);
    return catalog(tx, filters, manage);
  });
}
export function changeModel(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor } = await directoryActor(token, "models.read", tx);
    requireAccess(permits(actor, "models.manage"));
    return persistModel(tx, modelCommand.parse(input), actor.id);
  });
}
