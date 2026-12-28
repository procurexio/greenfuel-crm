import "server-only";
import type { Prisma, PrismaClient } from "../../generated/prisma/client.ts";
import type { Message } from "../../lib/server/email/transport.ts";
import { dateLabel } from "../../lib/time.ts";
import { address } from "../notifications/schemas.ts";
import { customerMail } from "../notifications/templates/email.ts";
import { publicPath } from "./token.ts";
type Db = Prisma.TransactionClient;
export const updates = "customer.updates";
// The few moments a customer cares about.
const moments: Record<string, string> = {
  "complaint.create": "registered",
  "dealer.submit": "registered",
  "visit.schedule": "visit",
  "visit.reschedule": "visit",
  "rtp.approve": "repair",
  "shipping.dispatch": "dispatched",
  "complaint.close": "closed",
};
export async function contacts(tx: Db, complaintId: string) {
  const c = await tx.complaint.findUniqueOrThrow({
    where: { id: complaintId },
    select: { details: true, dealer: { select: { email: true } } },
  });
  const found = new Map<string, "customer" | "dealer">();
  const dealer = address.safeParse(c.dealer?.email).data;
  const customer = address.safeParse(
    (c.details as Record<string, unknown>).email,
  ).data;
  if (dealer) found.set(dealer, "dealer");
  if (customer) found.set(customer, "customer");
  return [...found].map(([address, audience]) => ({ address, audience }));
}
// Runs inside the transaction of the event, so a message never announces something that failed.
export async function queueUpdate(
  tx: Db,
  complaintId: string,
  eventId: string,
  action: string,
) {
  const kind = moments[action];
  if (!kind) return;
  const policy = await tx.mailPolicy.findUnique({
    where: { eventType: updates },
  });
  if (!policy?.enabled) return;
  const people = await contacts(tx, complaintId);
  if (people.length)
    await tx.customerMessage.createMany({
      skipDuplicates: true,
      data: people.map((p) => ({ ...p, complaintId, eventId, kind })),
    });
}
type Row = {
  id: string;
  complaintId: string;
  kind: string;
  audience: string;
  address: string;
  attempts: number;
  createdAt: Date;
};
async function content(db: PrismaClient, row: Row, origin: string) {
  const c = await db.complaint.findUniqueOrThrow({
    where: { id: row.complaintId },
    select: {
      id: true,
      reference: true,
      status: true,
      reportedModel: true,
      model: { select: { name: true } },
      assignments: {
        where: { endedAt: null },
        select: { visits: { orderBy: { version: "desc" }, take: 1 } },
      },
      requests: {
        where: { status: "APPROVED" },
        select: { challan: { select: { plan: true } } },
      },
    },
  });
  const visit = c.assignments.at(0)?.visits.at(0);
  const plan = c.requests.at(0)?.challan?.plan;
  const path = publicPath(row.kind === "closed" ? "rate" : "track", c);
  const current =
    row.kind === "visit"
      ? c.status === "VISIT_SCHEDULED" && !!visit
      : row.kind === "dispatched"
        ? c.status === "DISPATCHED" && !!plan
        : row.kind === "closed"
          ? c.status === "CLOSED"
          : row.kind === "repair"
            ? c.status !== "CLOSED"
            : true;
  if (!path || !current) return null;
  return customerMail({
    kind: row.kind,
    dealer: row.audience === "dealer",
    reference: c.reference,
    product: c.model?.name ?? c.reportedModel,
    visit:
      visit &&
      dateLabel(visit.plannedDate) +
        (visit.plannedTime ? ", " + visit.plannedTime : ""),
    courier: plan?.courier,
    tracking: plan?.tracking,
    expected: plan?.expected ? dateLabel(plan.expected) : undefined,
    link: new URL(path, origin).href,
  });
}
// Safe to run from several places at once. Each message is claimed before it is sent.
export async function sendCustomerMail(
  db: PrismaClient,
  send: (to: string, id: string, message: Message) => Promise<unknown>,
  options: {
    origin: string;
    // Outside production only this address may receive anything.
    only?: string | null;
    complaintId?: string;
    max?: number;
  },
) {
  await db.$executeRaw`UPDATE customer_message SET status='FAILED',last_error=coalesce(last_error,'FAILED') WHERE status IN ('PENDING','PROCESSING') AND attempts>=5 AND next_attempt_at<=now()`;
  for (let n = 0; n < (options.max ?? 10); n++) {
    const [row] = await db.$queryRaw<Row[]>`
WITH next AS (SELECT id FROM customer_message WHERE status IN ('PENDING','PROCESSING') AND attempts<5 AND next_attempt_at<=now()
 AND (${options.complaintId ?? null}::uuid IS NULL OR complaint_id=${options.complaintId ?? null}::uuid)
 ORDER BY next_attempt_at,id LIMIT 1 FOR UPDATE SKIP LOCKED)
UPDATE customer_message m SET status='PROCESSING',attempts=attempts+1,next_attempt_at=now()+interval '5 minutes'
FROM next WHERE m.id=next.id
RETURNING m.id,complaint_id AS "complaintId",kind,audience,address,attempts,created_at AS "createdAt"`;
    if (!row) return;
    const finish = (data: Prisma.CustomerMessageUpdateInput) =>
      db.customerMessage.update({ where: { id: row.id }, data });
    const skip = (lastError: string) =>
      finish({ status: "SKIPPED", lastError });
    if (options.only !== undefined && row.address !== options.only) {
      await skip("TEST_MODE");
      continue;
    }
    if (Date.now() - row.createdAt.getTime() > 86_400_000) {
      await skip("OLD");
      continue;
    }
    const message = await content(db, row, options.origin);
    if (!message) {
      await skip("CHANGED");
      continue;
    }
    try {
      await send(row.address, row.id, message);
      await finish({ status: "SENT", sentAt: new Date(), lastError: null });
    } catch (error) {
      const { code, responseCode } = (error ?? {}) as {
        code?: string;
        responseCode?: number;
      };
      const lastError = code === "EAUTH" ? "LOGIN" : "FAILED";
      // A refused address will not get better. Everything else is worth another try.
      const final =
        row.attempts >= 5 || (code !== "EAUTH" && (responseCode ?? 0) >= 500);
      await finish({
        status: final ? "FAILED" : "PENDING",
        lastError,
        nextAttemptAt: new Date(Date.now() + 60_000 * 2 ** row.attempts),
      });
    }
  }
}
