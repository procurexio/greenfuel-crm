import "server-only";
import {
  administrator,
  provisionEmployee,
  deactivateEmployee,
} from "@/features/auth/server/service";
import {
  transaction,
  audit,
  activePlant,
} from "@/features/auth/server/repository";
import { mayManage } from "@/features/auth/server/policy";
import { RuleError } from "@/features/admin/schemas";
import { employeeRecords, target, revokeAll } from "./repository";
import { command } from "./schemas";

export function employees(token: string, input: unknown) {
  return transaction(async (tx) => {
    await administrator(token, tx);
    return employeeRecords(tx, input);
  });
}
export async function changeEmployee(token: string, input: unknown) {
  await administrator(token);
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
  if (data.kind === "deactivate") {
    await deactivateEmployee(token, id);
    return id;
  }
  return transaction(async (tx) => {
    const actor = await administrator(token, tx);
    const user = await target(tx, id);
    const global = user.memberships.some((m) => m.role === "APPLICATION_ADMIN");
    const selfProfile =
      actor.id === id &&
      global &&
      data.kind === "edit" &&
      data.loginKey === user.loginKey;
    if (!selfProfile && !mayManage(actor, id, global))
      throw new RuleError("This administrator account is protected.");
    let plantId: string | undefined;
    let action = "employee." + data.kind;
    let revoke = true;
    switch (data.kind) {
      case "edit": {
        const email = data.email ?? null;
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
          await audit(tx, "employee.email.changed", actor.id, id);
        revoke = user.loginKey !== data.loginKey;
        break;
      }
      case "activate":
        if (user.active || !user.memberships.some((m) => m.plant?.active))
          throw new RuleError(
            "Activation requires an inactive account with an active plant grant.",
          );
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
    return id;
  });
}
