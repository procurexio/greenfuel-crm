import "server-only";
import { z } from "zod";
import { transaction } from "../../auth/server/repository";
import { directoryActor } from "../../auth/server/service";
import { requireAccess } from "../../auth/server/policy";
import { eligibleDelivery } from "./eligibility";
import { policy, events } from "./registry";
import { address } from "../schemas";
import { updates } from "../../tracking/messages";
export const statuses = ["PENDING", "PROCESSING", "SKIPPED", "SENT", "FAILED"];
export const display = (status: string) =>
  status === "SENT" ? "SMTP accepted" : status;
export function deliveries(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { scope } = await directoryActor(token, "complaints.read", tx);
    const filters = z.object({
      page: z.coerce.number().int().min(1).max(100000).default(1),
      q: z.string().trim().max(100).default(""),
      status: z.enum(["", ...statuses]).default(""),
      type: z
        .string()
        .refine((v) => !v || !!policy(v))
        .default(""),
    });
    const parsed = filters.safeParse(input);
    const f = parsed.success ? parsed.data : filters.parse({});
    const term = { contains: f.q, mode: "insensitive" as const };
    const rows = await tx.emailDelivery.findMany({
      where: {
        ...(!scope.global && {
          plantId: { in: scope.ids },
          complaint: { plantId: { in: scope.ids } },
          eventType: { not: "catalog" },
        }),
        ...(f.type && { AND: [{ eventType: f.type }] }),
        status: f.status || undefined,
        ...(f.q && {
          OR: [
            { complaint: { reference: term } },
            { recipient: { displayName: term } },
          ],
        }),
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (f.page - 1) * 20,
      take: 21,
      select: {
        id: true,
        plant: { select: { name: true } },
        recipient: { select: { displayName: true, email: true } },
        complaint: { select: { reference: true, id: true } },
        eventType: true,
        createdAt: true,
        status: true,
        attempts: true,
        lastAttemptAt: true,
        nextAttemptAt: true,
        sentAt: true,
        lastError: true,
      },
    });
    const settings = await tx.mailPolicy.findMany({ where: { enabled: true } });
    return {
      global: scope.global,
      invalidFilters: !parsed.success,
      f,
      more: rows.length > 20,
      rows: rows.slice(0, 20).map(({ recipient, ...row }) => ({
        ...row,
        name: recipient.displayName,
        missing: !address.safeParse(recipient.email).success,
      })),
      customers: settings.some((s) => s.eventType === updates),
      policies: events.map((e) => ({
        ...e,
        on: settings.some((s) => s.eventType === e.type),
      })),
    };
  });
}
export function changeMail(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "complaints.read", tx);
    requireAccess(scope.global);
    const command = z
      .discriminatedUnion("action", [
        z.object({ action: z.literal("retry"), id: z.uuid() }),
        z.object({ action: z.enum(["enable", "disable"]), type: z.string() }),
      ])
      .parse(input);
    if (command.action === "retry") {
      const d = await tx.emailDelivery.findUniqueOrThrow({
        where: { id: command.id },
      });
      requireAccess(d.complaintId && ["FAILED", "SKIPPED"].includes(d.status));
      const emailSnapshot = (await eligibleDelivery(tx, d))?.email;
      requireAccess(emailSnapshot);
      requireAccess(
        !(await tx.emailDelivery.findFirst({
          where: {
            eventType: d.eventType,
            eventId: d.eventId,
            id: { not: d.id },
            emailSnapshot,
          },
        })),
      );
      await tx.emailDelivery.update({
        where: { id: d.id, status: d.status },
        data: {
          emailSnapshot,
          status: "PENDING",
          attempts: 0,
          nextAttemptAt: new Date(),
          lastError: null,
        },
      });
      await tx.auditEvent.create({
        data: {
          actorId: actor.id,
          plantId: d.plantId,
          complaintId: d.complaintId,
          action: "mail.retry." + d.id,
        },
      });
    } else {
      const eventType = command.type;
      requireAccess(
        eventType === updates ||
          (policy(eventType) && eventType !== "escalation.raise"),
      );
      const on = command.action === "enable";
      const previous = await tx.mailPolicy.findUnique({ where: { eventType } });
      requireAccess((previous?.enabled ?? false) !== on);
      await tx.$executeRaw`INSERT INTO mail_policy(event_type,enabled) VALUES(${eventType},${on}) ON CONFLICT(event_type) DO UPDATE SET enabled=excluded.enabled,changed_at=CURRENT_TIMESTAMP`;
      await tx.auditEvent.create({
        data: {
          actorId: actor.id,
          action: "mail." + command.action + "." + eventType,
        },
      });
    }
  });
}
