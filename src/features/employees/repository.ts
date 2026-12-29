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
  const { id, page, status, q, role, plantId } = filters;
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
  // Everyone has one role, so the list reads roles and can group them by plant.
  const where: Prisma.MembershipWhereInput = {
    ...visible,
    AND: role ? [{ role }] : [],
    user: {
      active: status === "all" ? undefined : status === "active",
      OR: ["loginKey", "displayName", "email"].map((k) => ({
        [k]: { contains: q, mode: "insensitive" },
      })),
    },
  };
  const inPlants = {
    ...where,
    plantId: scope.global
      ? plantId || { not: null }
      : { in: scope.ids.filter((p) => !plantId || p === plantId) },
  } satisfies Prisma.MembershipWhereInput;
  const listed = {
    id: true,
    role: true,
    plantId: true,
    plant: { select: { code: true, name: true, active: true } },
    user: {
      select: {
        ...profile,
        sessions: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { createdAt: true },
        },
        passwordLinks: {
          select: {
            purpose: true,
            usedAt: true,
            voidedAt: true,
            expiresAt: true,
          },
        },
      },
    },
  } as const satisfies Prisma.MembershipSelect;
  const detail = Boolean(id || filters.new);
  const employee = id
    ? await tx.appUser.findFirst({
        where: { ...allowed, id },
        select: {
          ...profile,
          passwordLinks: {
            orderBy: { createdAt: "desc" },
            select: {
              purpose: true,
              createdAt: true,
              usedAt: true,
              voidedAt: true,
              expiresAt: true,
            },
          },
          createdAt: true,
          sessions: {
            orderBy: { createdAt: "asc" },
            take: 1,
            select: { createdAt: true },
          },
          onboarding: { select: { appAt: true } },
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
  const rows = id
    ? []
    : await tx.membership.findMany({
        where: inPlants,
        select: listed,
        orderBy: [
          { plant: { name: "asc" } },
          { plantId: "asc" },
          { role: "asc" },
          { user: { displayName: "asc" } },
          { id: "asc" },
        ],
        skip: (page - 1) * size,
        take: size,
      });
  // The administrator and developers stand above the plants on the first page.
  const office =
    id || !scope.global || plantId || page > 1
      ? []
      : await tx.membership.findMany({
          where: { ...where, plantId: null },
          select: listed,
          orderBy: [{ role: "asc" }, { user: { displayName: "asc" } }],
          take: 20,
        });
  const places = id
    ? []
    : await tx.plant.findMany({
        where: {
          active: true,
          ...(!scope.global && { id: { in: scope.ids } }),
        },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          memberships: {
            where: { ...visible, user: { active: true } },
            select: { role: true },
          },
        },
      });
  return {
    globalAccess: scope.global,
    filters,
    employee,
    plants,
    office,
    rows,
    places: places.map(({ memberships, ...p }) => ({
      ...p,
      people: memberships.length,
      admins: memberships.filter((m) => m.role === "PLANT_ADMIN").length,
    })),
    count: id ? 0 : await tx.membership.count({ where: inPlants }),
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
