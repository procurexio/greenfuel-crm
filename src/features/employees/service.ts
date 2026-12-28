import "server-only";
import {
  directoryActor,
  provisionEmployee,
} from "@/features/auth/server/service";
import {
  requireOwnSignIn,
  requireTransferred,
  disableAccount,
  transaction,
  type Transaction,
  audit,
  activePlant,
} from "@/features/auth/server/repository";
import {
  mayManage,
  allowGrant,
  operationalRoles,
  requireAccess,
} from "@/features/auth/server/policy";
import { RuleError } from "@/features/admin/schemas";
import { employeeRecords, target, revokeAll } from "./repository";
import { command } from "./schemas";

export function employees(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { scope } = await directoryActor(token, "staff.manage", tx);
    return employeeRecords(tx, input, scope);
  });
}
type Target = Awaited<ReturnType<typeof target>>;
// Password links are for people whose whole account the administrator looks after.
export async function requireWholeAccount(
  tx: Transaction,
  token: string,
  id: string,
) {
  const { actor, scope } = await directoryActor(token, "staff.manage", tx);
  const user: Target = await target(tx, id);
  const grants = user.memberships;
  requireAccess(
    user.active &&
      (scope.global
        ? mayManage(
            actor,
            id,
            grants.some((g) => g.role === "APPLICATION_ADMIN"),
          )
        : actor.id !== id &&
          grants.length > 0 &&
          grants.every((g) => operationalRoles.includes(g.role)) &&
          grants.every((g) => g.plantId && scope.ids.includes(g.plantId)) &&
          new Set(grants.map((g) => g.plantId)).size === 1),
  );
  return { actor, user, plantId: grants[0]?.plantId ?? undefined };
}
export async function changeEmployee(token: string, input: unknown) {
  await directoryActor(token, "staff.manage");
  const data = command.parse(input);
  if (data.kind === "create") {
    if (data.password !== data.repeat)
      throw new RuleError("Passwords do not match.");
    const { loginKey, displayName, email, password, role, plantId } = data;
    return (
      await provisionEmployee(token, {
        loginKey,
        displayName,
        email,
        password,
        role,
        plantId,
      })
    ).id;
  }
  const { id } = data;

  return transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "staff.manage", tx);
    const user = await target(tx, id);
    const global = user.memberships.some((m) => m.role === "APPLICATION_ADMIN");
    const selfProfile =
      actor.id === id &&
      global &&
      data.kind === "edit" &&
      data.loginKey === user.loginKey;
    let plantId: string | undefined;
    if (scope.global) {
      requireAccess(selfProfile || mayManage(actor, id, global));
    } else {
      const grants = user.memberships;
      requireAccess(
        actor.id !== id &&
          grants.every((g) => operationalRoles.includes(g.role)) &&
          grants.some((g) => g.plantId && scope.ids.includes(g.plantId)),
      );
      if (data.kind === "grant")
        requireAccess(allowGrant(scope, data.role, data.plantId));
      else if (data.kind === "end")
        requireAccess(
          grants.some(
            (g) =>
              g.id === data.membershipId &&
              g.plantId &&
              scope.ids.includes(g.plantId),
          ),
        );
      else {
        requireAccess(new Set(grants.map((g) => g.plantId)).size === 1);
        plantId = grants[0].plantId!;
        if (data.kind === "edit")
          requireAccess(data.loginKey === user.loginKey);
      }
    }
    let action = "employee." + data.kind;
    let revoke = true;
    switch (data.kind) {
      case "edit": {
        const email = data.email ?? null;
        if (
          user.active &&
          (email !== user.email || data.loginKey !== user.loginKey)
        )
          await requireOwnSignIn(tx, { loginKey: data.loginKey, email }, id);
        await tx.appUser.update({
          where: { id },
          data: {
            loginKey: data.loginKey,
            displayName: data.displayName,
            email,
          },
          select: { id: true },
        });
        if (email !== user.email)
          await audit(tx, "employee.email.changed", actor.id, id, plantId);
        revoke = user.loginKey !== data.loginKey;
        break;
      }
      case "deactivate":
        await disableAccount(tx, id);
        revoke = false;
        action = "employee.deactivated";
        break;
      case "activate":
        if (user.active || !user.memberships.some((m) => m.plant?.active))
          throw new RuleError(
            "Activation requires an inactive account with an active plant grant.",
          );
        await requireOwnSignIn(tx, user, id);
        await tx.appUser.update({
          where: { id, active: false },
          data: { active: true },
          select: { id: true },
        });
        break;
      case "grant":
        plantId = data.plantId;
        if (!user.active || !(await activePlant(tx, plantId)))
          throw new RuleError("Choose an active employee and plant.");
        await tx.membership.create({
          data: { userId: id, plantId, role: data.role, grantedBy: actor.id },
          select: { id: true },
        });
        action += "." + data.role;
        break;
      case "end": {
        const grant = user.memberships.find((m) => m.id === data.membershipId);
        if (
          !grant?.plantId ||
          !user.memberships.some((m) => m.id !== grant.id && m.plant?.active)
        )
          throw new RuleError(
            "Keep one active plant role. Add a replacement first or deactivate the employee.",
          );
        plantId = grant.plantId;
        if (grant.role === "FIELD_ENGINEER")
          await requireTransferred(tx, id, plantId);
        action += "." + grant.role;
        await tx.membership.update({
          where: { id: grant.id, userId: id, endedAt: null },
          data: { endedBy: actor.id, endedAt: new Date() },
          select: { id: true },
        });
        break;
      }
      case "revoke":
        break;
    }
    if (revoke) await revokeAll(tx, id);
    await audit(tx, action, actor.id, id, plantId);
    if (
      data.kind === "end" &&
      !scope.global &&
      !user.memberships.some(
        (g) =>
          g.id !== data.membershipId &&
          g.plantId &&
          scope.ids.includes(g.plantId),
      )
    )
      return "";
    return id;
  });
}
