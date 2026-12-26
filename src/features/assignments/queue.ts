import "server-only";
import { z } from "zod";
import { transaction, sessionOwner } from "../auth/server/repository";
import { digestToken } from "../auth/server/session";
import { engineerPlants, requireAccess } from "../auth/server/policy";
import { size } from "../admin/schemas";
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
        status: z.enum(["", "ASSIGNED"]).default(""),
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
          status: status || undefined,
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
        assignedAt: true,
        complaint: {
          select: {
            id: true,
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
      orderBy: [{ assignedAt: "desc" }, { id: "desc" }],
      skip: id ? 0 : (page - 1) * size,
      take: id ? 1 : size + 1,
    });
    return {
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
          assignedAt,
          id: c.id,
          reference: c.reference,
          registeredAt: c.registeredAt,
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
