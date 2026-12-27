import "server-only";
import { RuleError } from "@/features/admin/schemas";
import { database } from "@/lib/server/database";
import type { Prisma } from "@/generated/prisma/client";
import { resolveIdentity } from "./session";

export type Transaction = Prisma.TransactionClient;
export function transaction<T>(work: (tx: Transaction) => Promise<T>) {
  return database().$transaction(work, { isolationLevel: "Serializable" });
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

export function credentials(loginKey: string) {
  return database().appUser.findUnique({
    where: { loginKey },
    select: { id: true, passwordHash: true },
  });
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
  loginKey: string,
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
      loginKey,
      passwordHash,
      memberships: {
        some: {
          endedAt: null,
          OR: [
            { role: "APPLICATION_ADMIN", plantId: null },
            { plant: { active: true } },
          ],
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
export function newEmployee(tx: Transaction, data: Prisma.AppUserCreateInput) {
  return tx.appUser.create({ data, select: { id: true } });
}
export function activePlant(tx: Transaction, id: string) {
  return tx.plant.findFirst({
    where: { id, active: true },
    select: { id: true },
  });
}
export function isGlobal(tx: Transaction, userId: string) {
  return tx.membership.findFirst({
    where: { userId, role: "APPLICATION_ADMIN", endedAt: null },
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
