import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import type { Prisma } from "@/generated/prisma/client";
type Receipt = {
  userId: string;
  key: string;
  requestHash: string;
  done?: boolean;
};
const current = new AsyncLocalStorage<Receipt>();
export const withReceipt = <T>(receipt: Receipt, work: () => Promise<T>) =>
  current.run(receipt, work);
// What a command answers: the record it changed.
export function savedId(result: unknown) {
  const id =
    typeof result === "string"
      ? result
      : (result as { id?: unknown } | null | undefined)?.id;
  return { id: typeof id === "string" ? id : "" };
}
// Runs at the end of the first transaction of a request, so the receipt exists exactly when the change does.
export async function keepReceipt(
  tx: Prisma.TransactionClient,
  result: unknown,
) {
  const receipt = current.getStore();
  if (!receipt || receipt.done) return () => {};
  const { userId, key, requestHash } = receipt;
  await tx.apiReceipt.create({
    data: { userId, key, requestHash, response: savedId(result) },
    select: { key: true },
  });
  return () => {
    receipt.done = true;
  };
}
