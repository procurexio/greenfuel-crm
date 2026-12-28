import { history } from "../rtp/repository";
import "server-only";
import { visitHistory, productHistory } from "../field-visits/repository";
import { assignedStates } from "../field-visits/schemas";
import { z } from "zod";
import { transaction, sessionOwner } from "../auth/server/repository";
import { digestToken } from "../auth/server/session";
import { engineerPlants, requireAccess } from "../auth/server/policy";
import { size } from "../admin/schemas";
import { journeys } from "../journey/repository";
import { room } from "../cases/service";
import { plantDay } from "@/lib/time";
export function queue(token: string, input: unknown) {
  return transaction(async (tx) => {
    const digest = digestToken(token);
    const actor = digest ? await sessionOwner(digest, tx) : null;
    const plants = engineerPlants(actor);
    requireAccess(actor && plants.length);
    const { id, q, page, status } = z
      .object({
        id: z.uuid().optional(),
        q: z.string().trim().max(128).default(""),
        page: z.coerce.number().int().positive().max(100000).default(1),
        status: z.enum(["", ...assignedStates]).default(""),
      })
      .parse(input);
    const match = { contains: q, mode: "insensitive" as const };
    const rows = await tx.assignment.findMany({
      where: {
        engineerId: actor.id,
        endedAt: null,
        complaint: {
          id,
          plantId: { in: plants },
          status: status || (id ? undefined : { not: "CLOSED" }),
          ...(!id &&
            q && {
              OR: [
                { reference: match },
                { customerName: match },
                { reportedSerial: { contains: q } },
                { reportedModel: match },
              ],
            }),
        },
      },
      select: {
        id: true,
        assignedAt: true,
        complaint: {
          select: {
            id: true,
            version: true,
            plantId: true,
            customerId: true,
            unitId: true,
            creatorId: true,
            unit: { select: { serialCanonical: true, plantId: true } },
            closures: { orderBy: { version: "desc" }, take: 1 },
            registeredAt: true,
            customerName: true,
            reference: true,
            reportedModel: true,
            reportedSerial: true,
            status: true,
            details: true,
            original: true,
            identification: true,
            model: { select: { name: true } },
          },
        },
      },
      orderBy: [{ complaint: { registeredAt: "asc" } }, { id: "desc" }],
      skip: id ? 0 : (page - 1) * size,
      take: id ? 1 : size + 1,
    });
    const known = await journeys(
      tx,
      rows.map((r) => r.complaint.id),
    );
    const current = id ? rows[0] : undefined;
    const c = current?.complaint;
    const visits =
      current && c
        ? {
            assignmentId: current.id,
            inspectionOnly: !c.creatorId && !c.unitId,
            version: c.version,
            registered:
              c.unit?.plantId === c.plantId ? c.unit.serialCanonical : null,
            requests: await history(tx, c.id),
            history: await visitHistory(tx, c.id),
            previous: await productHistory(tx, c),
            room: await room(tx, actor, c.id),
          }
        : null;
    return {
      now: Date.now(),
      today: plantDay(new Date()),
      visits,
      id,
      q,
      status,
      page,
      more: rows.length > size,
      rows: rows.slice(0, size).map(({ assignedAt, complaint: c }) => {
        const { address, city, postalCode, issue, phone, email, description } =
          c.details as Record<string, string>;
        const { state } = c.original as Record<string, string>;
        return {
          work: known.get(c.id)!,
          assignedAt,
          id: c.id,
          reference: c.reference,
          registeredAt: c.registeredAt,
          closures: c.closures.map(({ days, band, outcome }) => ({
            days,
            band,
            outcome,
          })),
          customer: c.customerName,
          model: c.model?.name ?? c.reportedModel,
          serial: c.reportedSerial,
          status: c.status,
          location: [address, city, state, postalCode]
            .filter(Boolean)
            .join(", "),
          issue,
          detail: id
            ? {
                phone,
                email,
                description,
                identification: c.identification,
                reportedModel: c.reportedModel,
              }
            : null,
        };
      }),
    };
  });
}
