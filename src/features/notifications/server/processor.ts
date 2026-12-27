import type { Content } from "../templates/email.ts";
import { eligibleDelivery } from "./eligibility.ts";
import "server-only";
import { assignmentMessage } from "./assignment.ts";
import type { PrismaClient } from "../../../generated/prisma/client.ts";
import { claim, finish } from "./repository.ts";

export function failure(error: unknown, attempts: number) {
  const code = Number(
    (error as { responseCode?: number } | null)?.responseCode,
  );
  if (code >= 500 && code < 600)
    return { status: "FAILED", lastError: "PERMANENT" };
  if (attempts >= 5) return { status: "FAILED", lastError: "EXHAUSTED" };
  return {
    status: "PENDING",
    lastError: "TEMPORARY",
    nextAttemptAt: new Date(Date.now() + 60000 * 2 ** (attempts - 1)),
  };
}
export async function processOne(
  db: PrismaClient,
  send: (to: string, id: string, message: Content) => Promise<string | null>,
  eventId?: string,
) {
  const job = await claim(db, eventId);
  if (!job) return false;
  if (job.status === "FAILED") return true;
  const target = await eligibleDelivery(db, job);
  const email = target?.email;
  const message = target?.assignment
    ? await assignmentMessage(db, job)
    : target?.content;
  if (!message || !email || email !== job.emailSnapshot) {
    await finish(db, job, { status: "SKIPPED", lastError: "UNAVAILABLE" });
    return true;
  }
  let providerId;
  try {
    providerId = await send(email, job.id, message);
  } catch (error) {
    await finish(db, job, failure(error, job.attempts));
    return true;
  }
  await finish(db, job, {
    status: "SENT",
    sentAt: new Date(),
    providerId,
    lastError: null,
  });
  return true;
}
