import "server-only";
import { randomUUID } from "node:crypto";
import type { PrismaClient } from "../../../generated/prisma/client.ts";
export async function claim(db: PrismaClient, eventId?: string) {
  const lease = randomUUID();
  const [row] = await db.$queryRaw<
    {
      id: string;
      eventId: string;
      eventType: string;
      complaintId: string | null;
      recipientId: string;
      plantId: string;
      emailSnapshot: string;
      attempts: number;
      leaseId: string;
      status: string;
    }[]
  >`
WITH candidate AS (
 SELECT id FROM email_delivery WHERE (${eventId ?? null}::uuid IS NULL OR event_id=${eventId ?? null}::uuid) AND
 ((status='PENDING' AND next_attempt_at<=now()) OR (status='PROCESSING' AND lease_until<=now()))
 ORDER BY next_attempt_at,id LIMIT 1 FOR UPDATE SKIP LOCKED
)
UPDATE email_delivery d SET
 last_attempt_at=CASE WHEN attempts<5 THEN now() ELSE last_attempt_at END,
 status=CASE WHEN attempts>=5 THEN 'FAILED' ELSE 'PROCESSING' END,
 last_error=CASE WHEN attempts>=5 THEN 'EXHAUSTED' ELSE last_error END,
 attempts=least(5,attempts+1),
 lease_id=CASE WHEN attempts<5 THEN ${lease}::uuid END,
 lease_until=CASE WHEN attempts<5 THEN now()+interval '5 minutes' END
FROM candidate WHERE d.id=candidate.id
RETURNING d.id,event_type AS "eventType",complaint_id AS "complaintId",event_id AS "eventId",recipient_id AS "recipientId",plant_id AS "plantId",email_snapshot AS "emailSnapshot",attempts,lease_id AS "leaseId",status`;
  return row;
}
export type Job = Awaited<ReturnType<typeof claim>>;
export function finish(
  db: PrismaClient,
  job: Job,
  result: {
    status: string;
    lastError: string | null;
    providerId?: string | null;
    sentAt?: Date;
    nextAttemptAt?: Date;
  },
) {
  return db.emailDelivery.updateMany({
    where: { id: job.id, status: "PROCESSING", leaseId: job.leaseId },
    data: { ...result, leaseId: null, leaseUntil: null },
  });
}
