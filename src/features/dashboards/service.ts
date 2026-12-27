import "server-only";
import { transaction, sessionOwner } from "../auth/server/repository";
import { digestToken } from "../auth/server/session";
import {
  requireAccess,
  hasAccountAccess,
  permits,
  engineerPlants,
  directoryScope,
} from "../auth/server/policy";
import { context } from "../reports/scope";
import { management } from "./management";
import { operations, type Team } from "./operations";
export function dashboard(token: string, input: unknown) {
  return transaction(async (tx) => {
    const digest = digestToken(token);
    const actor = digest ? await sessionOwner(digest, tx) : null;
    requireAccess(actor && hasAccountAccess(actor));
    const admin = directoryScope(actor, "complaints.read")
      ? await management(tx, await context(tx, token, input))
      : null;
    const panels = [];
    for (const role of [
      "FIELD_ENGINEER",
      "PLANT_TEAM",
      "BRC",
    ] as const satisfies Team[]) {
      const ids =
        role === "FIELD_ENGINEER"
          ? engineerPlants(actor)
          : actor.grants.flatMap((g) =>
              g.role === role &&
              g.plantId &&
              permits(
                actor,
                role === "BRC" ? "incoming.read" : "receipt.record",
                { plantId: g.plantId },
              )
                ? [g.plantId]
                : [],
            );
      if (ids.length) panels.push(await operations(tx, role, ids, actor.id));
    }
    requireAccess(admin || panels.length);
    return { admin, panels };
  });
}
