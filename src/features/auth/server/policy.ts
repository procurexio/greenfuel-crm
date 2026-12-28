import "server-only";
import type { Identity, Grant } from "../identity";

const rights = {
  APPLICATION_ADMIN: [
    "models.read",
    "models.manage",
    "returns.read",
    "complaints.read",
    "units.read",
    "access.manage",
    "audit.read",
    "settings.manage",
    "reports.global",
  ],
  // Sees how the system runs and what went wrong. No customer data and no changes to cases.
  DEVELOPER: ["system.read", "audit.read"],
  PLANT_ADMIN: [
    "models.read",
    "returns.read",
    "complaints.read",
    "units.read",
    "units.manage",
    "staff.manage",
    "customers.manage",
    "dealers.manage",
    "audit.plant",
    "complaints.create",
    "complaints.assign",
    "complaints.close",
    "complaints.escalate",
    "complaints.reopen",
    "rtp.decide",
    "reports.plant",
  ],
  FIELD_ENGINEER: ["complaints.mine", "visits.record", "rtp.request"],
  PLANT_TEAM: [
    "returns.read",
    "pickup.record",
    "receipt.record",
    "handover.record",
  ],
  BRC: [
    "incoming.read",
    "repair.record",
    "spares.record",
    "qc.record",
    "dispatch.record",
    "delivery.record",
  ],
} as const satisfies Record<Grant["role"], readonly string[]>;
// Neither belongs to a plant. Both are created on the server only and need a second step to sign in.
export const globalRoles: Grant["role"][] = ["APPLICATION_ADMIN", "DEVELOPER"];
export type Permission = (typeof rights)[keyof typeof rights][number];
type Scope = { plantId?: string; assignedEngineerId?: string };

export function permits(
  actor: Identity | null,
  permission: Permission,
  scope: Scope = {},
) {
  if (!actor?.active || !actor.id) return false;
  return actor.grants.some(({ role, plantId }) => {
    if (
      !Object.hasOwn(rights, role) ||
      !(rights[role] as readonly string[]).includes(permission)
    )
      return false;
    if (globalRoles.includes(role))
      return plantId === null && scope.plantId === undefined;
    if (!plantId || plantId !== scope.plantId) return false;
    return role !== "FIELD_ENGINEER" || scope.assignedEngineerId === actor.id;
  });
}

export function mayManage(
  actor: Identity | null,
  targetId: string,
  globalTarget: boolean,
) {
  return (
    Boolean(targetId) &&
    permits(actor, "access.manage") &&
    actor?.id !== targetId &&
    !globalTarget
  );
}

export function hasAccountAccess(actor: Identity | null) {
  return Boolean(
    actor?.active &&
    actor.id &&
    actor.grants.length &&
    actor.grants.every(
      (g) =>
        Object.hasOwn(rights, g.role) &&
        (globalRoles.includes(g.role)
          ? g.plantId === null
          : Boolean(g.plantId)),
    ),
  );
}
export type DirectoryPermission =
  | "complaints.read"
  | "units.read"
  | "units.manage"
  | "models.read"
  | "staff.manage"
  | "customers.manage"
  | "dealers.manage";
export type DirectoryScope = { global: boolean; ids: string[] };
export const operationalRoles: Grant["role"][] = [
  "FIELD_ENGINEER",
  "PLANT_TEAM",
  "BRC",
];
export function directoryScope(
  actor: Identity | null,
  permission: DirectoryPermission,
): DirectoryScope | null {
  if (!actor || !hasAccountAccess(actor)) return null;
  if (permits(actor, "access.manage"))
    return permission === "units.manage" ? null : { global: true, ids: [] };
  const ids = actor.grants.flatMap((g) =>
    g.plantId && permits(actor, permission, { plantId: g.plantId })
      ? [g.plantId]
      : [],
  );
  return ids.length ? { global: false, ids: [...new Set(ids)] } : null;
}
export function requireAccess(ok: unknown): asserts ok {
  if (!ok) throw Error("Access denied");
}
export function allowGrant(
  scope: DirectoryScope,
  role: Grant["role"],
  plantId: string,
) {
  return (
    !globalRoles.includes(role) &&
    (scope.global ||
      (operationalRoles.includes(role) && scope.ids.includes(plantId)))
  );
}
export function engineerPlants(actor: Identity | null) {
  if (!actor || !hasAccountAccess(actor)) return [];
  return actor.grants.flatMap((g) =>
    g.plantId &&
    permits(actor, "complaints.mine", {
      plantId: g.plantId,
      assignedEngineerId: actor.id,
    })
      ? [g.plantId]
      : [],
  );
}
