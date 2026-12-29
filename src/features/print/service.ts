import "server-only";
import { z } from "zod";
import { requireAccess } from "../auth/server/policy";
import { transaction } from "../auth/server/repository";
import { caseSelect, caseWhere, desks } from "../cases/access";
import { person } from "../cases/service";
import { papers, type Paper } from "./schemas";
const name = { select: { displayName: true } };
// One read for all three papers. Each page shows only the part it is about.
export function paper(token: string, kind: Paper, input: unknown) {
  const id = z.uuid().parse(input);
  return transaction(async (tx) => {
    const actor = await person(tx, token);
    const found = await tx.complaint.findFirst({
      where: { AND: [{ id }, caseWhere(actor)] },
      select: caseSelect,
    });
    const held = found ? desks(actor, found) : [];
    // Receipts and challans belong to the plant, not to the engineer.
    requireAccess(
      held.some((d) => kind === "job" || d !== "Engineer") && held.length,
    );
    const c = await tx.complaint.findUniqueOrThrow({
      where: { id },
      include: {
        plant: { select: { name: true, code: true } },
        model: { select: { name: true, code: true } },
        unit: { select: { serialCanonical: true } },
        assignments: {
          where: { endedAt: null },
          select: {
            engineer: name,
            visits: { orderBy: { version: "desc" }, take: 5 },
          },
        },
        requests: {
          where: { status: "APPROVED" },
          include: {
            movements: {
              orderBy: { version: "asc" },
              include: {
                actor: name,
                employee: name,
                repairs: {
                  orderBy: { version: "asc" },
                  take: 200,
                  include: { performer: name },
                },
              },
            },
            challan: {
              include: {
                actor: name,
                plan: { include: { dispatch: { include: { actor: name } } } },
              },
            },
          },
        },
      },
    });
    const request = c.requests.at(0) ?? null;
    if (kind === "grn")
      requireAccess(request?.movements.some((m) => m.kind === "grn"));
    if (kind === "challan") requireAccess(request?.challan);
    return {
      kind,
      now: new Date(),
      by: actor.displayName,
      // The Repair Centre does not see phone and address on its screens either.
      contact: held.some((d) => d !== "BRC"),
      c,
      request,
    };
  });
}
export type PaperData = Awaited<ReturnType<typeof paper>>;
// Which papers exist for a case and may be opened by this person.
export async function availablePapers(
  token: string,
  id: string,
): Promise<Paper[]> {
  const kinds: Paper[] = [];
  for (const kind of Object.keys(papers) as Paper[])
    if (
      await paper(token, kind, id).then(
        () => true,
        (error: unknown) => {
          if ((error as Error)?.message === "Access denied") return false;
          throw error;
        },
      )
    )
      kinds.push(kind);
  return kinds;
}
