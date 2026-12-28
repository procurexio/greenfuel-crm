import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Transaction } from "@/features/auth/server/repository";
import {
  operationalRoles,
  type DirectoryScope,
} from "@/features/auth/server/policy";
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
export async function employeeRecords(
  tx: Transaction,
  input: unknown,
  scope: DirectoryScope,
) {
  const filters = employeeFilters.parse(input);
  const { id, page, status, q, role, sort } = filters;
  const visible = {
    endedAt: null,
    ...(!scope.global && {
      plantId: { in: scope.ids },
      role: { in: operationalRoles },
    }),
  };
  const allowed: Prisma.AppUserWhereInput = scope.global
    ? {}
    : {
        memberships: {
          some: visible,
          none: { endedAt: null, role: { notIn: operationalRoles } },
        },
      };
  const where: Prisma.AppUserWhereInput = {
    active: status === "all" ? undefined : status === "active",
    AND: [
      allowed,
      ...(role
        ? [{ memberships: { some: { AND: [visible, { role }] } } }]
        : []),
    ],
    OR: ["loginKey", "displayName", "email"].map((k) => ({
      [k]: { contains: q, mode: "insensitive" },
    })),
  };
  const detail = Boolean(id || filters.new);
  const employee = id
    ? await tx.appUser.findFirst({
        where: { ...allowed, id },
        select: {
          ...profile,
          passwordLinks: {
            orderBy: { createdAt: "desc" },
            select: { purpose: true, createdAt: true, usedAt: true },
          },
          assignedJobs: {
            where: {
              endedAt: null,
              ...(!scope.global && {
                complaint: { plantId: { in: scope.ids } },
              }),
            },
            select: {
              complaint: {
                select: {
                  id: true,
                  reference: true,
                  plant: { select: { name: true } },
                },
              },
            },
            orderBy: { assignedAt: "asc" },
          },
          _count: { select: { memberships: { where: { endedAt: null } } } },
          memberships: {
            where: visible,
            select: membership,
            orderBy: { grantedAt: "asc" },
          },
          affected: {
            ...history(filters.log),
            where: {
              action: { startsWith: "employee." },
              ...(!scope.global && { plantId: { in: scope.ids } }),
            },
          },
        },
      })
    : null;
  const plants = detail
    ? await tx.plant.findMany({
        where: {
          active: true,
          ...(!scope.global && { id: { in: scope.ids } }),
        },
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
          memberships: { select: { role: true }, where: visible },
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
    globalAccess: scope.global,
    shared:
      !!employee &&
      !scope.global &&
      (employee._count.memberships !== employee.memberships.length ||
        new Set(employee.memberships.map((m) => m.plantId)).size !== 1),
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
