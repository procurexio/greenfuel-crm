import "server-only";
import { transaction, type Transaction } from "../auth/server/repository";
import { directoryActor } from "../auth/server/service";
import { size } from "../admin/schemas";
import { filters } from "./schemas";
import { pending } from "../field-visits/schemas";
const name = { select: { displayName: true } };
export function history(tx: Transaction, complaintId: string) {
  return tx.rtpRequest.findMany({
    where: { complaintId },
    orderBy: { requestedAt: "desc" },
    include: {
      requester: name,
      reviewer: name,
      visit: {
        select: { actualDate: true, verification: true, observedSerial: true },
      },
    },
  });
}
export function approvals(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "complaints.read", tx);
    const f = filters.parse(input);
    const allowed = scope.global ? {} : { plantId: { in: scope.ids } };
    const record = f.id
      ? await tx.rtpRequest.findFirst({
          where: { id: f.id, complaint: allowed },
          include: {
            requester: name,
            reviewer: name,
            visit: { include: { assignment: { select: { engineer: name } } } },
            complaint: {
              include: {
                closures: { orderBy: { version: "desc" }, take: 1 },
                plant: { select: { name: true } },
                unit: { select: { plantId: true, serialCanonical: true } },
                model: { select: { name: true } },
                assignments: {
                  where: { endedAt: null },
                  select: { id: true, engineerId: true, engineer: name },
                },
              },
            },
          },
        })
      : null;
    const match = { contains: f.q, mode: "insensitive" as const };
    const where = {
      complaint: {
        ...allowed,
        ...(f.q && {
          OR: [
            { reference: match },
            { customerName: match },
            { reportedModel: match },
            { reportedSerial: { contains: f.q } },
          ],
        }),
      },
    };
    const counts = f.id
      ? []
      : await tx.rtpRequest.groupBy({ by: ["status"], where, _count: true });
    const rows = f.id
      ? []
      : await tx.rtpRequest.findMany({
          where: { ...where, status: f.status || undefined },
          orderBy: [{ requestedAt: "desc" }, { id: "desc" }],
          skip: (f.page - 1) * size,
          take: size + 1,
          select: {
            id: true,
            status: true,
            reason: true,
            requestedAt: true,
            complaint: {
              select: {
                reference: true,
                customerName: true,
                reportedModel: true,
                reportedSerial: true,
                closures: { orderBy: { version: "desc" }, take: 1 },
                registeredAt: true,
                plant: { select: { name: true } },
                assignments: {
                  where: { endedAt: null },
                  select: { engineer: name },
                },
              },
            },
          },
        });
    const past = record ? await history(tx, record.complaintId) : [];
    const review =
      record &&
      (record.complaint.identification !== "Linked" ||
        past.some((r) => r.visit.verification !== "Matched") ||
        (await tx.fieldVisit.findFirst({
          where: {
            assignment: { complaintId: record.complaintId },
            verification: { in: pending },
          },
          select: { id: true },
        })));
    return {
      f,
      record,
      past,
      review: !!review,
      canDecide:
        !scope.global &&
        record?.requestedBy !== actor.id &&
        record?.complaint.assignments[0]?.engineerId !== actor.id,
      counts,
      rows: rows.slice(0, size),
      more: rows.length > size,
    };
  });
}
