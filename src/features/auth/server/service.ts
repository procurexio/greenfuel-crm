import "server-only";
import { RuleError } from "@/features/admin/schemas";
import { loginSchema, employeeSchema, passwordSchema } from "../schemas";
import { z } from "zod";
import { digestToken, issueSession } from "./session";
import { hashPassword, verifyPassword } from "./password";
import {
  permits,
  mayManage,
  directoryScope,
  requireAccess,
  allowGrant,
  type DirectoryPermission,
} from "./policy";
import * as repo from "./repository";
import { allowance } from "@/lib/server/allowance";
import { createHash, randomBytes } from "node:crypto";
import { reserveAttempt } from "./throttle";
import { sendCode, type Deliver } from "./second-step";

export const bucket = (key: string) =>
  "login-" + createHash("sha256").update(key).digest("hex").slice(0, 5);
// The first step. The administrator and developers get a challenge instead of a session.
export async function beginSignIn(
  input: unknown,
  // Null refuses accounts that need a code instead of sending one.
  deliver?: Deliver | null,
): Promise<{ token: string } | { challenge: string } | null> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return null;
  const { loginKey, password } = parsed.data;
  const release = reserveAttempt(loginKey);
  if (!release) return null;
  try {
    if (!(await allowance(bucket(loginKey), 5))) return null;
    const account = await repo.credentials(loginKey);
    // Email and login ID share one budget, so using both gives no extra guesses.
    const permitted =
      !account ||
      account.loginKey === loginKey ||
      (await allowance(bucket(account.loginKey), 5));
    const matches =
      (await verifyPassword(password, account?.passwordHash)) && permitted;
    if (matches && account?.active && (await repo.isGlobal(account.id)))
      return deliver === null
        ? null
        : { challenge: await sendCode(account, deliver) };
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
      return { token: session.token };
    });
  } finally {
    release();
  }
}
// For accounts with one step. Never signs in the administrator or a developer.
export async function authenticate(input: unknown) {
  const result = await beginSignIn(input, null);
  return result && "token" in result ? result.token : null;
}

export async function currentEmployee(token?: string) {
  const digest = digestToken(token ?? "");
  return digest ? repo.sessionOwner(digest) : null;
}
export async function logout(token?: string) {
  const digest = digestToken(token ?? "");
  if (digest) await repo.revokeSession(digest);
}

// Returns the token of a fresh session. Every earlier session of this person ends.
export async function changeOwnPassword(token: string, input: unknown) {
  const user = await currentEmployee(token);
  if (!user) throw new RuleError("Sign in again to change your password.");
  const { current, password, repeat } = passwordSchema.parse(input);
  if (password !== repeat)
    throw new RuleError("The new passwords do not match.");
  if (password === current)
    throw new RuleError("Choose a password you are not using now.");
  const account = await repo.ownCredentials(user.id);
  const release = reserveAttempt(account.loginKey);
  if (!release)
    throw new RuleError("Too many attempts. Wait a minute and try again.");
  try {
    // Guessing here counts against the same budget as signing in.
    if (!(await allowance(bucket(account.loginKey), 5)))
      throw new RuleError("Too many attempts. Wait a minute and try again.");
    if (!(await verifyPassword(current, account.passwordHash)))
      throw new RuleError("Your current password is not correct.");
    const verifier = await hashPassword(password);
    const session = issueSession();
    return await repo.transaction(async (tx) => {
      if (
        !(await repo.replacePassword(
          tx,
          digestToken(token)!,
          account.passwordHash,
          verifier,
        )) ||
        !(await repo.persistSession(
          tx,
          user.id,
          account.loginKey,
          verifier,
          session.tokenDigest,
          session.expiresAt,
        ))
      )
        throw new RuleError("Sign in again to change your password.");
      await repo.voidLinks(tx, user.id);
      await repo.audit(tx, "employee.password.changed", user.id, user.id);
      return session.token;
    });
  } finally {
    release();
  }
}
export async function administrator(token: string, tx?: repo.Transaction) {
  const digest = digestToken(token);
  const actor = digest ? await repo.sessionOwner(digest, tx) : null;
  if (!actor || !permits(actor, "access.manage"))
    throw new Error("Access denied");
  return actor;
}

export async function directoryActor(
  token: string,
  permission: DirectoryPermission,
  tx?: repo.Transaction,
) {
  const digest = digestToken(token);
  const actor = digest ? await repo.sessionOwner(digest, tx) : null;
  const scope = directoryScope(actor, permission);
  requireAccess(actor && scope);
  return { actor, scope };
}
// Internal commands only. Never accept the actor or their grants from a caller.
export async function provisionEmployee(token: string, input: unknown) {
  const initial = await directoryActor(token, "staff.manage");
  const { plantId, role, password, ...details } = employeeSchema
    .extend({ password: employeeSchema.shape.password.optional() })
    .parse(input);
  requireAccess(allowGrant(initial.scope, role, plantId));
  // Without a password nobody can sign in until the invitation link is used.
  const passwordHash = await hashPassword(
    password ?? randomBytes(48).toString("base64url"),
  );
  return repo.transaction(async (tx) => {
    const { actor, scope } = await directoryActor(token, "staff.manage", tx);
    requireAccess(allowGrant(scope, role, plantId));
    if (!(await repo.activePlant(tx, plantId)))
      throw new Error("Plant unavailable");
    await repo.requireOwnSignIn(tx, details);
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
    if (!mayManage(actor, id, Boolean(await repo.isGlobal(id, tx))))
      throw new Error("Access denied");
    await repo.disableAccount(tx, id);
    await repo.audit(tx, "employee.deactivated", actor.id, id);
  });
}
