import "server-only";
import type { Identity, Grant } from "../identity";

const rights = {
  APPLICATION_ADMIN: [
    "access.manage",
    "audit.read",
    "settings.manage",
    "reports.global",
  ],
  PLANT_ADMIN: [
    "complaints.create",
    "complaints.assign",
    "rtp.decide",
    "reports.plant",
  ],
  FIELD_ENGINEER: ["visits.record", "rtp.request"],
  PLANT_TEAM: ["pickup.record", "receipt.record", "handover.record"],
  BRC: ["repair.record", "spares.record", "qc.record", "dispatch.record"],
} as const satisfies Record<Grant["role"], readonly string[]>;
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
    if (role === "APPLICATION_ADMIN")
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
        (g.role === "APPLICATION_ADMIN"
          ? g.plantId === null
          : Boolean(g.plantId)),
    ),
  );
}
export function contactScope(actor: Identity | null) {
  if (!actor || !hasAccountAccess(actor)) return null;
  if (permits(actor, "access.manage")) return { global: true, ids: [] };
  const ids = actor.grants.flatMap((g) =>
    g.role === "PLANT_ADMIN" && g.plantId ? [g.plantId] : [],
  );
  return ids.length ? { global: false, ids } : null;
}
