import { workflowAudit } from "../notifications/server/routing";
import "server-only";
import { z } from "zod";
import { directoryActor } from "../auth/server/service";
import { transaction, type Transaction } from "../auth/server/repository";
import { requireAccess, permits } from "../auth/server/policy";
import { activeKinds, delayed } from "./clock";
import { RuleError } from "../admin/schemas";
const command = z.object({
  id: z.uuid(),
  version: z.coerce.number().int().positive(),
  kind: z.enum(["raise", "follow", "resolve"]),
  remarks: z.string().trim().min(1).max(1500),
});
type Target = { id: string; version: number; plantId: string };
async function append(
  tx: Transaction,
  c: Target,
  actorId: string,
  kind: "closure" | "raise" | "follow" | "resolve",
  remarks: string,
) {
  const previous = await tx.escalationEvent.findFirst({
    where: { complaintId: c.id },
    orderBy: { version: "desc" },
  });
  const open = activeKinds.includes(previous?.kind ?? "");
  if (kind === "closure" && !open) return;
  if ((kind === "raise") === open)
    throw new RuleError("Refresh to check the current escalation.");
  await tx.escalationEvent.create({
    data: {
      complaintId: c.id,
      actorId,
      previousId: previous?.id,
      kind,
      remarks,
      version: c.version + 1,
    },
  });
  await workflowAudit(tx, {
    data: {
      plantId: c.plantId,
      actorId,
      complaintId: c.id,
      action: "escalation." + kind,
    },
  });
}
export function endOnClosure(tx: Transaction, c: Target, actorId: string) {
  return append(tx, c, actorId, "closure", "Ended at complaint closure.");
}
export function escalate(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "complaints.read", tx);
    requireAccess(!scope.global);
    const { id, version, kind, remarks } = command.parse(input);
    const c = await tx.complaint.findFirstOrThrow({
      where: {
        id,
        version,
        status: { not: "CLOSED" },
        plantId: { in: scope.ids },
        plant: { active: true },
      },
      select: { id: true, version: true, plantId: true, registeredAt: true },
    });
    requireAccess(
      permits(actor, "complaints.escalate", { plantId: c.plantId }),
    );
    const [{ now }] = await tx.$queryRaw<
      { now: Date }[]
    >`SELECT CURRENT_TIMESTAMP(3) AS now`;
    requireAccess(delayed(c.registeredAt, now.getTime()));
    await tx.complaint.update({
      where: { id, version },
      data: { version: { increment: 1 } },
      select: { id: true },
    });
    await append(tx, c, actor.id, kind, remarks);
    return id;
  });
}
