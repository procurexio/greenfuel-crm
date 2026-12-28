import "server-only";
import type { Transaction } from "@/features/auth/server/repository";
import { size, directory } from "@/features/admin/schemas";
import { history } from "@/features/admin/history";
const fields = { id: true, code: true, name: true, active: true } as const;
export async function plantRecords(tx: Transaction, input: unknown) {
  const filters = directory.parse(input);
  const { page, q, status, id } = filters;
  const where = {
    active: status === "all" ? undefined : status === "active",
    OR: ["name", "code"].map((k) => ({
      [k]: { contains: q, mode: "insensitive" },
    })),
  };
  if (id || filters.new)
    return {
      filters,
      plant: id
        ? await tx.plant.findUnique({
            where: { id },
            select: {
              ...fields,
              events: {
                ...history(filters.log),
                where: { action: { startsWith: "plant." } },
              },
            },
          })
        : null,
      rows: [],
      count: 0,
    };
  return {
    filters,
    plant: null,
    rows: await tx.plant.findMany({
      where,
      select: fields,
      orderBy: { code: "asc" },
      skip: (page - 1) * size,
      take: size,
    }),
    count: await tx.plant.count({ where }),
  };
}
export function hasDependencies(tx: Transaction, id: string) {
  return tx.plant.findFirst({
    where: {
      id,
      OR: [
        { customers: { some: { active: true } } },
        { dealers: { some: { active: true } } },
        { memberships: { some: { endedAt: null } } },
        { deliveries: { some: { status: { in: ["PENDING", "PROCESSING"] } } } },
      ],
    },
    select: { id: true },
  });
}
