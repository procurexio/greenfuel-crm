import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Transaction } from "@/features/auth/server/repository";
import { size } from "@/features/admin/schemas";
import { history } from "@/features/admin/history";
import { employeeFilters } from "./schemas";
const profile = {
  id: true,
  loginKey: true,
  displayName: true,
  email: true,
  active: true,
} as const;
const membership = {
  id: true,
  role: true,
  plantId: true,
  plant: { select: { code: true, name: true, active: true } },
} as const;
export async function employeeRecords(tx: Transaction, input: unknown) {
  const filters = employeeFilters.parse(input);
  const { id, page, status, q, role, sort } = filters;
  const where: Prisma.AppUserWhereInput = {
    active: status === "all" ? undefined : status === "active",
    memberships: role ? { some: { role, endedAt: null } } : undefined,
    OR: ["loginKey", "displayName", "email"].map((k) => ({
      [k]: { contains: q, mode: "insensitive" },
    })),
  };
  const detail = Boolean(id || filters.new);
  const employee = id
    ? await tx.appUser.findUnique({
        where: { id },
        select: {
          ...profile,
          memberships: {
            where: { endedAt: null },
            select: membership,
            orderBy: { grantedAt: "asc" },
          },
          affected: {
            ...history,
            where: { action: { startsWith: "employee." } },
          },
        },
      })
    : null;
  const plants = detail
    ? await tx.plant.findMany({
        where: { active: true },
        select: { id: true, code: true, name: true },
        orderBy: { code: "asc" },
      })
    : [];
  const rows = detail
    ? []
    : await tx.appUser.findMany({
        where,
        select: {
          ...profile,
          memberships: { select: { role: true }, where: { endedAt: null } },
        },
        orderBy: [
          sort === "recent"
            ? { createdAt: "desc" }
            : sort === "login"
              ? { loginKey: "asc" }
              : { displayName: "asc" },
          { id: "asc" },
        ],
        skip: (page - 1) * size,
        take: size,
      });
  return {
    filters,
    employee,
    plants,
    rows,
    count: detail ? 0 : await tx.appUser.count({ where }),
  };
}
export function target(tx: Transaction, id: string) {
  return tx.appUser.findUniqueOrThrow({
    where: { id },
    select: {
      ...profile,
      memberships: { where: { endedAt: null }, select: membership },
    },
  });
}
export function revokeAll(tx: Transaction, userId: string) {
  return tx.$executeRaw`UPDATE auth_session SET revoked_at=greatest(clock_timestamp(),created_at) WHERE user_id=${userId}::uuid AND revoked_at IS NULL`;
}
