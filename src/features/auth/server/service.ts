import "server-only";
import { loginSchema, employeeSchema } from "../schemas";
import { z } from "zod";
import { digestToken, issueSession } from "./session";
import { hashPassword, verifyPassword } from "./password";
import { permits, mayManage } from "./policy";
import * as repo from "./repository";
import { reserveAttempt } from "./throttle";

export async function authenticate(input: unknown) {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return null;
  const { loginKey, password } = parsed.data;
  const release = reserveAttempt(loginKey);
  if (!release) return null;
  try {
    const account = await repo.credentials(loginKey);
    const matches = await verifyPassword(password, account?.passwordHash);
    const session = issueSession();
    return await repo.transaction(async (tx) => {
      if (
        !matches ||
        !account ||
        !(await repo.persistSession(
          tx,
          account.id,
          loginKey,
          account.passwordHash,
          session.tokenDigest,
          session.expiresAt,
        ))
      ) {
        await repo.audit(tx, "session.denied", undefined, account?.id);
        return null;
      }
      await repo.audit(tx, "session.login", account.id);
      return session.token;
    });
  } finally {
    release();
  }
}

export async function currentEmployee(token?: string) {
  const digest = digestToken(token ?? "");
  return digest ? repo.sessionOwner(digest) : null;
}
export async function logout(token?: string) {
  const digest = digestToken(token ?? "");
  if (digest) await repo.revokeSession(digest);
}

export async function administrator(token: string, tx?: repo.Transaction) {
  const digest = digestToken(token);
  const actor = digest ? await repo.sessionOwner(digest, tx) : null;
  if (!actor || !permits(actor, "access.manage"))
    throw new Error("Access denied");
  return actor;
}

// Internal commands only. Never accept the actor or their grants from a caller.
export async function provisionEmployee(token: string, input: unknown) {
  await administrator(token);
  const { plantId, role, password, ...details } = employeeSchema.parse(input);
  const passwordHash = await hashPassword(password);
  return repo.transaction(async (tx) => {
    const actor = await administrator(token, tx);
    if (!(await repo.activePlant(tx, plantId)))
      throw new Error("Plant unavailable");
    const employee = await repo.newEmployee(tx, {
      ...details,
      passwordHash,
      active: true,
      memberships: {
        create: {
          role,
          plant: { connect: { id: plantId } },
          grantor: { connect: { id: actor.id } },
        },
      },
    });
    await repo.audit(tx, "employee.created", actor.id, employee.id, plantId);
    return employee;
  });
}
export async function deactivateEmployee(token: string, employeeId: string) {
  const id = z.uuid().parse(employeeId);
  return repo.transaction(async (tx) => {
    const actor = await administrator(token, tx);
    if (!mayManage(actor, id, Boolean(await repo.isGlobal(tx, id))))
      throw new Error("Access denied");
    await repo.disableAccount(tx, id);
    await repo.audit(tx, "employee.deactivated", actor.id, id);
  });
}
