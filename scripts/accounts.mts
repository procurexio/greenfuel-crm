// The accounts above the plants: the one Application Administrator and the developers.
// They can be created and changed only here, by someone with the database owner's password.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";
import type { Prisma } from "../src/generated/prisma/client.ts";
import { connectionOptions } from "../src/config/environment.ts";
import { employeeSchema } from "../src/features/auth/schemas.ts";
import { hashPassword } from "../src/features/auth/server/password.ts";
import { address } from "../src/features/notifications/schemas.ts";
import { localTarget } from "./local-target.mts";
import type { Ask } from "./terminal.mts";

export const operations = [
  "bootstrap",
  "admin-email",
  "admin-password",
  "add-developer",
  "developer-password",
  "remove-developer",
] as const;
export type Operation = (typeof operations)[number];
export const isOperation = (v: unknown): v is Operation =>
  operations.includes(v as Operation);

// A mistake the operator can correct. Everything else is reported without details.
export class Refused extends Error {}

export function ownerConnection(stage: string) {
  const target = localTarget(stage, process.env);
  return new PrismaClient({
    adapter: new PrismaPg(connectionOptions(target.url, false)),
  });
}
type Tx = Prisma.TransactionClient;
function locked<T>(db: PrismaClient, work: (tx: Tx) => Promise<T>) {
  return db.$transaction(
    async (tx) => {
      // Same lock as the grant and account-state triggers. Recheck after acquisition.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(709,1)`;
      return work(tx);
    },
    { isolationLevel: "ReadCommitted" },
  );
}
const person = employeeSchema
  .pick({ loginKey: true, displayName: true, password: true })
  .extend({ email: address });
async function unused(tx: Tx, email: string, loginKey?: string, id?: string) {
  if (
    await tx.appUser.findFirst({
      where: {
        id: { not: id },
        OR: [
          { email },
          { loginKey: email },
          ...(loginKey ? [{ email: loginKey }, { loginKey }] : []),
        ],
      },
      select: { id: true },
    })
  )
    throw new Refused(
      "Another account already uses this email address or login ID. Nothing was changed.",
    );
}
async function current(
  tx: Tx,
  role: "APPLICATION_ADMIN" | "DEVELOPER",
  loginKey?: string,
) {
  const found = await tx.membership.findFirst({
    where: { role, endedAt: null, user: { active: true, loginKey } },
    select: { id: true, userId: true, user: { select: { email: true } } },
  });
  if (!found) throw new Refused("There is no such account.");
  return found;
}
async function note(tx: Tx, action: string, subjectId: string) {
  await tx.auditEvent.create({
    data: { action, subjectId },
    select: { id: true },
  });
}
async function endAccess(tx: Tx, userId: string) {
  await tx.$executeRaw`UPDATE auth_session SET revoked_at=greatest(clock_timestamp(),created_at) WHERE user_id=${userId}::uuid AND revoked_at IS NULL`;
  await tx.signInCode.updateMany({
    where: { userId, usedAt: null, voidedAt: null },
    data: { voidedAt: new Date() },
  });
}
export async function bootstrap(db: PrismaClient, input: unknown) {
  const { password, ...employee } = person.parse(input);
  const passwordHash = await hashPassword(password);
  return locked(db, async (tx) => {
    if ((await tx.appUser.count()) !== 0)
      throw new Refused(
        "This CRM already has accounts. The administrator is created once, on an empty installation.",
      );
    const first = await tx.appUser.create({
      data: {
        ...employee,
        passwordHash,
        active: true,
        memberships: { create: { role: "APPLICATION_ADMIN" } },
      },
      select: { id: true },
    });
    await note(tx, "administrator.bootstrap", first.id);
    return first;
  });
}
export function setAdminEmail(db: PrismaClient, input: unknown) {
  const email = address.parse(input);
  return locked(db, async (tx) => {
    const admin = await current(tx, "APPLICATION_ADMIN");
    await unused(tx, email, undefined, admin.userId);
    await tx.appUser.update({
      where: { id: admin.userId },
      data: { email },
      select: { id: true },
    });
    await endAccess(tx, admin.userId);
    await note(tx, "administrator.email", admin.userId);
  });
}
export async function setPassword(
  db: PrismaClient,
  role: "APPLICATION_ADMIN" | "DEVELOPER",
  input: unknown,
  loginKey?: string,
) {
  const passwordHash = await hashPassword(
    employeeSchema.shape.password.parse(input),
  );
  return locked(db, async (tx) => {
    const { userId } = await current(tx, role, loginKey);
    await tx.appUser.update({
      where: { id: userId },
      data: { passwordHash },
      select: { id: true },
    });
    await endAccess(tx, userId);
    await note(tx, "administrator.password", userId);
  });
}
export async function addDeveloper(db: PrismaClient, input: unknown) {
  const { password, ...developer } = person.parse(input);
  const passwordHash = await hashPassword(password);
  return locked(db, async (tx) => {
    // The administrator comes first. An empty installation has nobody to answer for a developer.
    await current(tx, "APPLICATION_ADMIN");
    await unused(tx, developer.email, developer.loginKey);
    const made = await tx.appUser.create({
      data: {
        ...developer,
        passwordHash,
        active: true,
        memberships: { create: { role: "DEVELOPER" } },
      },
      select: { id: true },
    });
    await note(tx, "developer.created", made.id);
    return made;
  });
}
export function removeDeveloper(db: PrismaClient, loginKey: string) {
  return locked(db, async (tx) => {
    const { userId } = await current(tx, "DEVELOPER", loginKey);
    await tx.appUser.update({
      where: { id: userId },
      data: { active: false },
      select: { id: true },
    });
    await endAccess(tx, userId);
    await note(tx, "developer.removed", userId);
  });
}
async function secret(ask: Ask) {
  const password = await ask("New password (15 to 256 characters, hidden): ");
  if (!employeeSchema.shape.password.safeParse(password).success)
    throw new Refused("Use a password of 15 to 256 characters.");
  if (password !== (await ask("Repeat the password (hidden): ")))
    throw new Refused("The passwords do not match.");
  return password;
}
async function email(ask: Ask) {
  const value = address.safeParse(
    await ask("Email address (sign-in codes go there): ", true),
  );
  if (!value.success) throw new Refused("This is not an email address.");
  return value.data;
}
async function newPerson(ask: Ask) {
  const loginKey = employeeSchema.shape.loginKey.safeParse(
    await ask("Login ID, for example it.admin: ", true),
  );
  if (!loginKey.success)
    throw new Refused("Use letters, numbers, dots, hyphens or underscores.");
  return {
    loginKey: loginKey.data,
    displayName: await ask("Display name: ", true),
    email: await email(ask),
    password: await secret(ask),
  };
}
const which = (ask: Ask) =>
  ask("Login ID of the developer: ", true).then((v) => v.trim().toLowerCase());
export async function operate(
  db: PrismaClient,
  operation: Operation,
  ask: Ask,
) {
  switch (operation) {
    case "bootstrap":
      await bootstrap(db, await newPerson(ask));
      return "The administrator was created.";
    case "admin-email":
      await setAdminEmail(db, await email(ask));
      return "The administrator's email was changed. They are signed out everywhere.";
    case "admin-password":
      await setPassword(db, "APPLICATION_ADMIN", await secret(ask));
      return "The administrator's password was changed. They are signed out everywhere.";
    case "add-developer":
      await addDeveloper(db, await newPerson(ask));
      return "The developer was added.";
    case "developer-password": {
      const loginKey = await which(ask);
      await setPassword(db, "DEVELOPER", await secret(ask), loginKey);
      return "The developer's password was changed. They are signed out everywhere.";
    }
    case "remove-developer":
      await removeDeveloper(db, await which(ask));
      return "The developer can no longer sign in.";
  }
}
