import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { allowance } from "@/lib/server/allowance";
import { database } from "@/lib/server/database";
import { mailConfig } from "@/lib/server/email/config";
import { smtp } from "@/lib/server/email/transport";
import { limit } from "@/lib/server/limit";
import { RuleError } from "../admin/schemas";
import { requireAccess } from "../auth/server/policy";
import { transaction, type Transaction } from "../auth/server/repository";
import { caseSelect, caseWhere, desks } from "../cases/access";
import { person } from "../cases/service";
import { address } from "../notifications/schemas";
import { publish } from "../notifications/server/routing";
import { mailState } from "../passwords/service";
import { phases } from "../journey/steps";
import { contacts, sendCustomerMail } from "./messages";
import { publicStage, rating } from "./schemas";
import { publicPath, verify, type Use } from "./token";
const shown = 60 * 86_400_000;
export class Busy extends Error {}
async function open(use: Use, token: string) {
  const reference = verify(use, token);
  if (!reference) return null;
  const bucket = createHash("sha256").update(token).digest("hex").slice(0, 4);
  if (!(await allowance("track-" + bucket, 30))) throw new Busy();
  const c = await database().complaint.findUnique({
    where: { reference },
    select: {
      id: true,
      plantId: true,
      reference: true,
      status: true,
      registeredAt: true,
      reportedModel: true,
      model: { select: { name: true } },
      rating: { select: { score: true } },
      closures: { orderBy: { version: "desc" }, take: 1 },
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
  if (!c) return null;
  const closed = c.status === "CLOSED" ? c.closures.at(0) : undefined;
  if (closed && Date.now() - closed.recordedAt.getTime() > shown) return null;
  return { ...c, closed };
}
// Reads only. No names, addresses, phone numbers or serial numbers.
export async function track(token: string) {
  const c = await open("track", token);
  if (!c) return null;
  const { closed } = c;
  const visit = c.assignments.at(0)?.visits.at(0);
  const plan = c.requests.at(0)?.challan?.plan;
  const [title, text] = publicStage(c.status, closed?.outcome);
  return {
    reference: c.reference,
    product: c.model?.name ?? c.reportedModel,
    registeredAt: c.registeredAt,
    title,
    text,
    phases: phases(c.status, c.requests.length > 0, closed?.outcome),
    visit:
      c.status === "VISIT_SCHEDULED" && visit
        ? { date: visit.plannedDate, time: visit.plannedTime }
        : null,
    courier:
      plan && c.status === "DISPATCHED"
        ? {
            name: plan.courier,
            tracking: plan.tracking,
            url: plan.url,
            expected: plan.expected,
          }
        : null,
  };
}
export async function rateable(token: string) {
  const c = await open("rate", token);
  return (
    c && {
      reference: c.reference,
      product: c.model?.name ?? c.reportedModel,
      score: c.rating?.score ?? null,
      open: c.closed?.outcome === "RESOLVED" && !c.rating,
    }
  );
}
export async function rate(input: unknown) {
  const { token, score, comment } = rating.parse(input);
  const found = await open("rate", token);
  if (!found) throw new RuleError("This link no longer works.");
  await transaction(async (tx) => {
    const c = await tx.complaint.findUniqueOrThrow({
      where: { id: found.id },
      select: {
        status: true,
        rating: { select: { score: true } },
        closures: { orderBy: { version: "desc" }, take: 1 },
      },
    });
    if (c.rating)
      throw new RuleError("You have already rated this. Thank you.");
    if (c.status !== "CLOSED" || c.closures.at(0)?.outcome !== "RESOLVED")
      throw new RuleError("You can rate the service once it is completed.");
    await tx.complaintRating.create({
      data: { complaintId: found.id, score, comment },
      select: { complaintId: true },
    });
    const event = await tx.auditEvent.create({
      data: {
        action: "rating." + score,
        complaintId: found.id,
        plantId: found.plantId,
      },
      select: { id: true },
    });
    if (score <= 2) await publish(tx, found.id, event.id, "rating.low");
  });
}
// What the Plant Admin sees about the customer's side of a case.
export async function customerSide(
  tx: Transaction,
  c: { id: string; reference: string; status: string },
) {
  return {
    path: publicPath("track", c),
    ratePath: c.status === "CLOSED" ? publicPath("rate", c) : null,
    contacts: await contacts(tx, c.id),
    messages: await tx.customerMessage.findMany({
      where: { complaintId: c.id },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        kind: true,
        audience: true,
        address: true,
        status: true,
        lastError: true,
        createdAt: true,
        sentAt: true,
      },
    }),
    rating: await tx.complaintRating.findUnique({
      where: { complaintId: c.id },
      select: { score: true, comment: true, createdAt: true },
    }),
  };
}
// Sends whatever is waiting. Called after a page asks for alerts, and by the worker.
export async function drain(complaintId?: string) {
  if (mailState() !== "ready") return;
  const config = mailConfig(process.env)!;
  const client = smtp(config);
  await sendCustomerMail(
    database(),
    (to, id, message) => client.send(to, id, message),
    {
      origin: config.APP_URL,
      complaintId,
      max: 5,
      ...(config.CRM_ENV !== "production" && {
        only: address.safeParse(process.env.EMAIL_TEST_RECIPIENT).data ?? null,
      }),
    },
  );
}
// After the answer has gone out, so nobody waits for the mail server.
export function drainLater() {
  if (mailState() === "ready")
    after(() => drain().catch(() => console.warn("Customer mail paused")));
}
export async function sendTracking(token: string, input: unknown) {
  const id = z.uuid().parse(input);
  await limit("tracking", token, 10);
  await transaction(async (tx) => {
    const actor = await person(tx, token);
    const c = await tx.complaint.findFirst({
      where: { AND: [{ id }, caseWhere(actor)] },
      select: caseSelect,
    });
    requireAccess(
      c &&
        desks(actor, c).includes("Admin") &&
        !actor.grants.some((g) => g.role === "APPLICATION_ADMIN"),
    );
    if (!publicPath("track", c))
      throw new RuleError("Tracking links are not set up. Contact IT.");
    const people = await contacts(tx, id);
    if (!people.length)
      throw new RuleError(
        "There is no email address for the customer or dealer. Copy the link instead.",
      );
    const eventId = randomUUID();
    await tx.customerMessage.createMany({
      data: people.map((p) => ({
        ...p,
        complaintId: id,
        eventId,
        kind: "link",
      })),
    });
    await tx.auditEvent.create({
      data: {
        action: "tracking.sent",
        actorId: actor.id,
        complaintId: id,
        plantId: c.plantId,
      },
      select: { id: true },
    });
  });
  if (mailState() !== "ready")
    throw new RuleError(
      "Saved, but not sent yet: email is switched off in this CRM. Copy the link instead.",
    );
  await drain(id);
}
