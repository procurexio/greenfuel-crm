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
  voidLinks,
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
import { tellOldAddress } from "./notice";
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
            grants.some((g) => !g.plantId),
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

  let old: { name: string; address: string } | undefined;
  const saved = await transaction(async (tx) => {
    old = undefined;
    const { actor, scope } = await directoryActor(token, "staff.manage", tx);
    const user = await target(tx, id);
    const global = user.memberships.some((m) => !m.plantId);
    let plantId: string | undefined;
    if (scope.global) {
      // The administrator and developers are managed on the server only.
      requireAccess(mayManage(actor, id, global));
    } else {
      const grants = user.memberships;
      requireAccess(
        actor.id !== id &&
          grants.every((g) => operationalRoles.includes(g.role)) &&
          grants.length > 0 &&
          grants.every((g) => g.plantId && scope.ids.includes(g.plantId)),
      );
      if (data.kind === "role")
        requireAccess(allowGrant(scope, data.role, data.plantId));
      else {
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
        if (email !== user.email || data.loginKey !== user.loginKey)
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
        if (email !== user.email) {
          await audit(tx, "employee.email.changed", actor.id, id, plantId);
          // A link sent to the old mailbox must not open the account any more.
          await voidLinks(tx, id);
          if (user.email && user.active)
            old = { name: data.displayName, address: user.email };
        }
        revoke = user.loginKey !== data.loginKey || email !== user.email;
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
      case "role": {
        const [current] = user.memberships;
        if (!user.active || !(await activePlant(tx, data.plantId)))
          throw new RuleError("Choose an active employee and plant.");
        if (current?.role === data.role && current.plantId === data.plantId)
          throw new RuleError("They already have this role at this plant.");
        if (current) {
          if (current.role === "FIELD_ENGINEER")
            await requireTransferred(tx, id, current.plantId ?? undefined);
          await tx.membership.update({
            where: { id: current.id, userId: id, endedAt: null },
            data: { endedBy: actor.id, endedAt: new Date() },
            select: { id: true },
          });
          await audit(
            tx,
            "employee.end." + current.role,
            actor.id,
            id,
            current.plantId ?? undefined,
          );
        }
        // The database allows one open role per person.
        await tx.membership.create({
          data: {
            userId: id,
            plantId: data.plantId,
            role: data.role,
            grantedBy: actor.id,
          },
          select: { id: true },
        });
        plantId = data.plantId;
        action = "employee.grant." + data.role;
        break;
      }
      case "revoke":
        break;
    }
    if (revoke) await revokeAll(tx, id);
    await audit(tx, action, actor.id, id, plantId);
    return id;
  });
  if (old) await tellOldAddress(old.name, old.address);
  return saved;
}
