import "server-only";
import type { Transaction } from "@/features/auth/server/repository";
import { RuleError } from "./schemas";
export async function checkReferences(
  tx: Transaction,
  stateId: string | null,
  ids: string[],
) {
  if (
    stateId &&
    !(await tx.state.findFirst({
      where: { id: stateId, active: true },
      select: { id: true },
    }))
  )
    throw new RuleError("Choose an active state.");
  if (
    ids.length &&
    (await tx.plant.count({ where: { id: { in: ids }, active: true } })) !==
      ids.length
  )
    throw new RuleError("Choose active plants.");
}
