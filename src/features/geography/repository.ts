import "server-only";
import type { Transaction } from "@/features/auth/server/repository";
import { size, directory } from "@/features/admin/schemas";
import { history } from "@/features/admin/history";
import type { Geography } from "./schemas";
const fields = { id: true, name: true, code: true, active: true } as const;
export async function records(
  tx: Transaction,
  type: Geography,
  input: unknown,
) {
  const filters = directory.parse(input);
  const { id, page, status, q } = filters;
  if (id || filters.new) {
    const args = {
      where: { id },
      select: { ...fields, events: history(filters.log) },
    };
    const record = !id
      ? null
      : type === "state"
        ? await tx.state.findUnique(args)
        : await tx.zone.findUnique(args);
    return { filters, record, count: 0, rows: [] };
  }
  const search = {
    contains: q.replace(/[\\%_]/g, "\\$&"),
    mode: "insensitive" as const,
  };
  const where = {
    active: status === "all" ? undefined : status === "active",
    OR: q ? [{ name: search }, { code: search }] : undefined,
  };
  const args = {
    where,
    select: fields,
    orderBy: { code: "asc" as const },
    skip: (page - 1) * size,
    take: size,
  };
  const rows =
    type === "state"
      ? await tx.state.findMany(args)
      : await tx.zone.findMany(args);
  const count =
    type === "state"
      ? await tx.state.count({ where })
      : await tx.zone.count({ where });
  return { filters, record: null, rows, count };
}
