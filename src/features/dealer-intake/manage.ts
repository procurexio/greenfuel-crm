import "server-only";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { transaction } from "../auth/server/repository";
import { directoryActor } from "../auth/server/service";
import { requireAccess } from "../auth/server/policy";
import { credential, digest, registrationUrl } from "./credential";
export function managePortal(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { scope, actor } = await directoryActor(token, "dealers.manage", tx);
    const { id, action, current, plantId } = z
      .object({
        id: z.uuid(),
        plantId: z.uuid(),
        current: z.union([z.uuid(), z.literal("")]),
        action: z.enum([
          "enable",
          "disable",
          "generate",
          "rotate",
          "revoke",
          "view",
        ]),
      })
      .parse(input);
    requireAccess(scope.global || scope.ids.includes(plantId));
    const d = await tx.dealer.findFirstOrThrow({
      where: { id, plantId },
      include: { plant: true, tokens: { where: { revokedAt: null } } },
    });
    const live = d.tokens[0];
    requireAccess((live?.id ?? "") === current);
    if (!["disable", "revoke"].includes(action))
      requireAccess(
        d.active && d.plant.active && (action === "enable" || d.publicEnabled),
      );
    if (action === "view") {
      requireAccess(live);
      const secret = credential(live.id);
      requireAccess(digest(secret) === live.digest);
      return registrationUrl() + "#" + secret;
    }
    if (action === "enable" || action === "disable")
      await tx.dealer.update({
        where: { id, plantId, publicEnabled: action === "disable" },
        data: { publicEnabled: action === "enable" },
      });
    if (
      action === "rotate" ||
      action === "revoke" ||
      (action === "disable" && live)
    ) {
      requireAccess(live);
      await tx.dealerToken.update({
        where: { id: live.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    if (action === "generate" || action === "rotate") {
      requireAccess(!live || action === "rotate");
      registrationUrl();
      const key = randomUUID();
      await tx.dealerToken.create({
        data: { id: key, dealerId: id, digest: digest(credential(key)) },
      });
    }
    await tx.auditEvent.create({
      data: {
        dealerId: id,
        plantId,
        actorId: actor.id,
        action: "dealer.portal." + action,
      },
    });
    return id;
  });
}
