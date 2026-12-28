import "server-only";
import { z } from "zod";
import { directoryActor } from "../auth/server/service";
import { requireAccess } from "../auth/server/policy";
import { transaction } from "../auth/server/repository";
import { pushable } from "./events";
export function pushPolicies(token: string) {
  return transaction(async (tx) => {
    await directoryActor(token, "complaints.read", tx);
    const on = await tx.pushPolicy.findMany({ where: { enabled: true } });
    return new Set(on.map((p) => p.eventType));
  });
}
export function changePush(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "complaints.read", tx);
    requireAccess(scope.global);
    const { action, type: eventType } = z
      .object({
        action: z.enum(["enable", "disable"]),
        type: z.string().refine((t) => pushable.includes(t)),
      })
      .parse(input);
    const on = action === "enable";
    const previous = await tx.pushPolicy.findUnique({ where: { eventType } });
    requireAccess((previous?.enabled ?? false) !== on);
    await tx.pushPolicy.upsert({
      where: { eventType },
      create: { eventType, enabled: on },
      update: { enabled: on, changedAt: new Date() },
    });
    await tx.auditEvent.create({
      data: { actorId: actor.id, action: "push." + action + "." + eventType },
      select: { id: true },
    });
  });
}
