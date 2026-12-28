import "server-only";
import { RuleError } from "@/features/admin/schemas";
import { database } from "@/lib/server/database";
import type { Prisma } from "@/generated/prisma/client";
import { keepReceipt } from "@/lib/server/receipt";
import { resolveIdentity } from "./session";

export type Transaction = Prisma.TransactionClient;
// Two people saving at the same moment can conflict without either being wrong.
// The database rolls the loser back completely, so repeating the whole unit of work is safe.
const conflicts = 3;
function conflicted(error: unknown) {
  const { code, message } = (error ?? {}) as {
    code?: string;
    message?: string;
  };
  return (
    code === "P2034" ||
    code === "40001" ||
    /could not serialize access|TransactionWriteConflict/.test(message ?? "")
  );
}
export async function transaction<T>(
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      let committed = () => {};
      const result = await database().$transaction(
        async (tx) => {
          const value = await work(tx);
          committed = await keepReceipt(tx, value);
          return value;
        },
        { isolationLevel: "Serializable" },
      );
      committed();
      return result;
    } catch (error) {
      if (attempt > conflicts || !conflicted(error)) throw error;
      await new Promise((done) =>
        setTimeout(done, attempt * 20 + Math.random() * 30),
      );
    }
  }
}
const identityFields = {
  id: true,
  active: true,
  displayName: true,
  memberships: {
    where: { endedAt: null },
    select: {
      role: true,
      plantId: true,
      plant: { select: { active: true, name: true } },
    },
  },
} as const;

// Accepts a login ID or an email address. The database makes sure that each belongs to one person,
// and that nobody's login ID is another person's email.
export async function credentials(identifier: string) {
  return database().appUser.findFirst({
    where: { OR: [{ loginKey: identifier }, { email: identifier }] },
    select: { id: true, active: true, loginKey: true, passwordHash: true },
  });
}
// Every way of signing in must point to one person, also after someone has left. The database
// refuses a duplicate as well. This gives the reason in words.
export async function requireOwnSignIn(
  tx: Transaction,
  { loginKey, email }: { loginKey: string; email?: string | null },
  id?: string,
) {
  const other = { id: { not: id } };
  if (
    email &&
    (await tx.appUser.findFirst({
      where: { ...other, OR: [{ email }, { loginKey: email }] },
      select: { id: true },
    }))
  )
    throw new RuleError(
      "Another employee already uses this email address, or used it before they were deactivated. Each employee needs their own.",
    );
  if (
    await tx.appUser.findFirst({
      where: { ...other, email: loginKey },
      select: { id: true },
    })
  )
    throw new RuleError(
      "This login ID is another employee's email address. Choose a different one.",
    );
}
export async function sessionOwner(
  digest: string,
  db: Transaction = database(),
) {
  const session = await db.authSession.findUnique({
    where: { tokenDigest: digest },
    select: {
      revokedAt: true,
      expiresAt: true,
      user: { select: identityFields },
    },
  });
  if (!session) return null;
  const { memberships, ...user } = session.user;
  const grants = memberships
    .filter((m) => m.plantId === null || m.plant?.active)
    .map(({ role, plantId, plant }) => ({
      role,
      plantId,
      plantName: plant?.name,
    }));
  return resolveIdentity({ ...session, user: { ...user, grants } });
}
export function audit(
  tx: Transaction,
  action: string,
  actorId?: string,
  subjectId?: string,
  plantId?: string,
) {
  return tx.auditEvent.create({
    data: { action, actorId, subjectId, plantId },
    select: { id: true },
  });
}
export async function persistSession(
  tx: Transaction,
  userId: string,
  identifier: string,
  passwordHash: string,
  tokenDigest: string,
  expiresAt: Date,
) {
  // Serialize login against account deactivation. Do not hold a DB lock during scrypt.
  const locked = await tx.$queryRaw<
    { id: string }[]
  >`SELECT id FROM app_user WHERE id=${userId}::uuid FOR UPDATE`;
  if (!locked.length) return false;
  const account = await tx.appUser.findFirst({
    where: {
      id: userId,
      active: true,
      OR: [{ loginKey: identifier }, { email: identifier }],
      passwordHash,
      memberships: {
        some: {
          endedAt: null,
          OR: [{ plantId: null }, { plant: { active: true } }],
        },
      },
    },
    select: { id: true },
  });
  if (!account) return false;
  await tx.authSession.create({
    data: { userId, tokenDigest, expiresAt },
    select: { id: true },
  });
  return true;
}
export async function revokeSession(tokenDigest: string) {
  return transaction(async (tx) => {
    const session = await tx.authSession.findUnique({
      where: { tokenDigest },
      select: { userId: true },
    });
    if (!session) return;
    const result = await tx.authSession.updateMany({
      where: { tokenDigest, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (result.count) await audit(tx, "session.logout", session.userId);
  });
}
export function ownCredentials(id: string) {
  return database().appUser.findUniqueOrThrow({
    where: { id },
    select: { loginKey: true, passwordHash: true },
  });
}
// Runs as the table owner. The application role itself cannot write a password.
export async function replacePassword(
  tx: Transaction,
  digest: string,
  current: string,
  next: string,
) {
  const [row] = await tx.$queryRaw<
    { changed: boolean }[]
  >`SELECT change_own_password(${digest},${current},${next}) AS changed`;
  return row.changed;
}
const openLink = { voidedAt: null, usedAt: null };
export function voidLinks(tx: Transaction, userId: string) {
  return tx.passwordLink.updateMany({
    where: { userId, ...openLink },
    data: { voidedAt: new Date() },
  });
}
export async function newLink(
  tx: Transaction,
  data: Prisma.PasswordLinkUncheckedCreateInput,
) {
  // Only the newest link works.
  await voidLinks(tx, data.userId);
  return tx.passwordLink.create({ data, select: { id: true } });
}
// Runs as the table owner. Spends the link and saves the password in one step.
export async function redeemLink(
  tx: Transaction,
  digest: string,
  verifier: string,
) {
  const [row] = await tx.$queryRaw<
    { id: string | null }[]
  >`SELECT redeem_password_link(${digest},${verifier}) AS id`;
  return row.id;
}
export function ownProfile(tx: Transaction, id: string) {
  return tx.appUser.findUniqueOrThrow({
    where: { id },
    select: { loginKey: true, email: true, createdAt: true },
  });
}
export function liveSessions(tx: Transaction, userId: string) {
  return tx.authSession.findMany({
    where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true, tokenDigest: true, createdAt: true, expiresAt: true },
    orderBy: { createdAt: "desc" },
  });
}
export function endSessions(
  tx: Transaction,
  userId: string,
  keep: string,
  id: string | null = null,
) {
  return tx.$executeRaw`UPDATE auth_session SET revoked_at=greatest(clock_timestamp(),created_at) WHERE user_id=${userId}::uuid AND token_digest<>${keep} AND revoked_at IS NULL AND (${id}::uuid IS NULL OR id=${id}::uuid)`;
}
export function newEmployee(tx: Transaction, data: Prisma.AppUserCreateInput) {
  return tx.appUser.create({ data, select: { id: true } });
}
export function activePlant(tx: Transaction, id: string) {
  return tx.plant.findFirst({
    where: { id, active: true },
    select: { id: true },
  });
}
// The administrator and developers belong to no plant.
export const globalRole = { plantId: null, endedAt: null } as const;
export function isGlobal(userId: string, tx: Transaction = database()) {
  return tx.membership.findFirst({
    where: { userId, ...globalRole },
    select: { id: true },
  });
}
export async function requireTransferred(
  tx: Transaction,
  engineerId: string,
  plantId?: string,
) {
  if (
    await tx.assignment.findFirst({
      where: {
        engineerId,
        endedAt: null,
        complaint: { plantId, status: { not: "CLOSED" } },
      },
      select: { id: true },
    })
  )
    throw new RuleError(
      "Transfer outstanding complaints before removing engineer access.",
    );
}
export async function disableAccount(tx: Transaction, id: string) {
  await requireTransferred(tx, id);
  await tx.appUser.update({
    where: { id, active: true },
    data: { active: false },
    select: { id: true },
  });
  await tx.authSession.updateMany({
    where: { userId: id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
