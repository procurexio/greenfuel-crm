import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "../../generated/prisma/client.ts";
import { overdue } from "../alerts/overdue.ts";
import type { Identity } from "../auth/identity.ts";
import { hasAccountAccess } from "../auth/server/policy.ts";
import { caseWhere } from "../cases/access.ts";
import { ageBand } from "../sla/clock.ts";
import { pushText } from "./events.ts";
import { batchSize, type PushMessage, type PushProvider } from "./provider.ts";
// Every event already leaves one notice per person for the bell, with the audience, the duplicates
// and the author sorted out. Push only carries those notices to the phones of the same people.
const person = {
  id: true,
  displayName: true,
  active: true,
  memberships: {
    where: { endedAt: null },
    select: {
      role: true,
      plantId: true,
      plant: { select: { active: true, name: true } },
    },
  },
} as const satisfies Prisma.AppUserSelect;
type Person = Prisma.AppUserGetPayload<{ select: typeof person }>;
const identity = ({ memberships, ...user }: Person): Identity => ({
  ...user,
  grants: memberships.filter((m) => m.plantId === null || m.plant?.active),
});
// While testing, "only" limits everything to the phones of one person.
export async function enqueue(db: PrismaClient, only?: string) {
  const sla = await db.pushPolicy.count({
    where: { eventType: { startsWith: "SLA_" }, enabled: true },
  });
  if (sla) {
    const people = await db.appUser.findMany({
      where: { id: only, active: true, devices: { some: { revokedAt: null } } },
      select: person,
    });
    for (const p of people)
      await db.$transaction((tx) => overdue(tx, identity(p)));
  }
  // Nothing from before the phone was registered or the event was switched on, and nothing old.
  return db.$executeRaw`INSERT INTO push_delivery(id,notice_id,device_id)
SELECT gen_random_uuid(),n.id,d.id FROM notice n
JOIN push_device d ON d.user_id=n.user_id AND d.revoked_at IS NULL
JOIN push_policy p ON p.event_type=n.event_type AND p.enabled
WHERE n.read_at IS NULL AND n.created_at>greatest(now()-interval '1 day',d.created_at,p.changed_at)
 AND (${only ?? null}::uuid IS NULL OR n.user_id=${only ?? null}::uuid)
ON CONFLICT(notice_id,device_id) DO NOTHING`;
}
type Claimed = { id: string; attempts: number };
async function claim(db: PrismaClient, lease: string, only?: string) {
  return db.$queryRaw<Claimed[]>`WITH candidate AS (
 SELECT p.id FROM push_delivery p JOIN push_device d ON d.id=p.device_id
 WHERE ((p.status='PENDING' AND p.next_attempt_at<=now()) OR (p.status='PROCESSING' AND p.lease_until<=now()))
  AND (${only ?? null}::uuid IS NULL OR d.user_id=${only ?? null}::uuid)
 ORDER BY p.next_attempt_at,p.id LIMIT ${batchSize} FOR UPDATE OF p SKIP LOCKED
)
UPDATE push_delivery p SET status='PROCESSING',attempts=least(5,attempts+1),lease_id=${lease}::uuid,lease_until=now()+interval '5 minutes'
FROM candidate WHERE p.id=candidate.id RETURNING p.id,p.attempts`;
}
// Checked again right before sending: the person, their session, their access and the event.
async function prepare(
  db: PrismaClient,
  id: string,
): Promise<PushMessage | string> {
  const row = await db.pushDelivery.findUniqueOrThrow({
    where: { id },
    select: {
      device: {
        select: {
          token: true,
          revokedAt: true,
          session: { select: { revokedAt: true } },
          user: { select: person },
        },
      },
      notice: {
        select: {
          id: true,
          readAt: true,
          createdAt: true,
          eventType: true,
          eventId: true,
          complaintId: true,
        },
      },
    },
  });
  const { device, notice } = row;
  const actor = identity(device.user);
  if (device.revokedAt || device.session.revokedAt) return "SIGNED_OUT";
  if (!actor.active || !hasAccountAccess(actor)) return "NO_ACCESS";
  if (notice.readAt) return "ALREADY_READ";
  if (Date.now() - notice.createdAt.getTime() > 86_400_000) return "OLD";
  const { eventType } = notice;
  const policy = await db.pushPolicy.findUnique({ where: { eventType } });
  if (!policy?.enabled) return "SWITCHED_OFF";
  const c = await db.complaint.findFirst({
    where: { AND: [{ id: notice.complaintId }, caseWhere(actor)] },
    select: {
      reference: true,
      status: true,
      registeredAt: true,
      assignments: { where: { endedAt: null }, select: { id: true } },
    },
  });
  if (!c) return "NO_ACCESS";
  if (
    (eventType === "ENGINEER_ASSIGNED" &&
      !c.assignments.some((a) => a.id === notice.eventId)) ||
    (eventType.startsWith("SLA_") &&
      (c.status === "CLOSED" ||
        ageBand(c.registeredAt).band !==
          (eventType === "SLA_OVERDUE" ? "Red" : "Critical Red")))
  )
    return "NO_LONGER_TRUE";
  const text = pushText(eventType, c.reference);
  if (!text) return "UNKNOWN_EVENT";
  const unread = await db.notice.count({
    where: { userId: actor.id, readAt: null, complaint: caseWhere(actor) },
  });
  return {
    id,
    token: device.token,
    ...text,
    badge: unread,
    // Where to look, never what is there. The app asks the server again when it is tapped.
    data: { notice: notice.id },
  };
}
const retire = (db: PrismaClient, deliveryId: string) =>
  db.pushDevice.updateMany({
    where: { revokedAt: null, pushes: { some: { id: deliveryId } } },
    data: { revokedAt: new Date(), revokedReason: "invalid" },
  });
export async function sendBatch(
  db: PrismaClient,
  provider: PushProvider,
  only?: string,
) {
  const lease = randomUUID();
  const jobs = await claim(db, lease, only);
  const finish = (
    id: string,
    data: Prisma.PushDeliveryUpdateManyMutationInput,
  ) =>
    db.pushDelivery.updateMany({
      where: { id, status: "PROCESSING", leaseId: lease },
      data: { ...data, leaseId: null, leaseUntil: null },
    });
  const ready: { job: Claimed; message: PushMessage }[] = [];
  for (const job of jobs) {
    const message = await prepare(db, job.id);
    if (typeof message === "string")
      await finish(job.id, { status: "SKIPPED", lastError: message });
    else ready.push({ job, message });
  }
  const outcomes = ready.length
    ? await provider.send(ready.map((r) => r.message))
    : [];
  for (const [i, { job }] of ready.entries()) {
    const o = outcomes[i];
    if (o.state === "accepted")
      await finish(job.id, {
        status: "ACCEPTED",
        acceptedAt: new Date(),
        providerId: o.providerId,
        lastError: null,
      });
    else if (o.state === "gone") {
      await finish(job.id, { status: "FAILED", lastError: "DEVICE_GONE" });
      await retire(db, job.id);
    } else if (o.state === "failed" || job.attempts >= 5)
      await finish(job.id, { status: "FAILED", lastError: o.reason });
    else
      await finish(job.id, {
        status: "PENDING",
        lastError: o.reason,
        nextAttemptAt: new Date(Date.now() + 60_000 * 2 ** (job.attempts - 1)),
      });
  }
  return jobs.length;
}
// The push service answers later whether Google or Apple took the message.
export async function readReceipts(
  db: PrismaClient,
  provider: PushProvider,
  wait = 15 * 60_000,
) {
  const rows = await db.pushDelivery.findMany({
    where: {
      status: "ACCEPTED",
      providerId: { not: null },
      acceptedAt: { lte: new Date(Date.now() - wait) },
    },
    orderBy: { acceptedAt: "asc" },
    take: 300,
    select: { id: true, providerId: true, acceptedAt: true },
  });
  if (!rows.length) return 0;
  const receipts = await provider.receipts(rows.map((r) => r.providerId!));
  for (const { id, providerId, acceptedAt } of rows) {
    const r = receipts.get(providerId!) ?? "waiting";
    // Receipts are kept for a day. After that nobody will know.
    const lost = Date.now() - acceptedAt!.getTime() > 86_400_000;
    if (r === "waiting" && !lost) continue;
    await db.pushDelivery.updateMany({
      where: { id, status: "ACCEPTED" },
      data:
        r === "ok"
          ? { status: "HANDED_OVER" }
          : {
              status: "FAILED",
              lastError:
                r === "gone"
                  ? "DEVICE_GONE"
                  : r === "waiting"
                    ? "NO_RECEIPT"
                    : r.failed,
            },
    });
    if (r === "gone") await retire(db, id);
  }
  return rows.length;
}
export async function runPush(
  db: PrismaClient,
  provider: PushProvider,
  only?: string,
) {
  const queued = await enqueue(db, only);
  let sent = 0;
  for (let i = 0; i < 10; i++) {
    const n = await sendBatch(db, provider, only);
    sent += n;
    if (n < batchSize) break;
  }
  return { queued, handled: sent, receipts: await readReceipts(db, provider) };
}
