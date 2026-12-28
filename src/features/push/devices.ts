import "server-only";
import { z } from "zod";
import { requireAccess } from "../auth/server/policy";
import {
  sessionOwner,
  transaction,
  type Transaction,
} from "../auth/server/repository";
import { digestToken } from "../auth/server/session";
import { isPushToken } from "./provider";
const registration = z.object({
  token: z.string().max(300).refine(isPushToken),
  platform: z.enum(["android", "ios"]),
  name: z.string().trim().max(100).catch("Phone"),
  appVersion: z.string().trim().max(32).catch(""),
});
async function own(tx: Transaction, token: string) {
  const digest = digestToken(token);
  const user = digest ? await sessionOwner(digest, tx) : null;
  requireAccess(user && digest);
  const session = await tx.authSession.findUniqueOrThrow({
    where: { tokenDigest: digest },
    select: { id: true },
  });
  return { user, sessionId: session.id };
}
export function registerDevice(token: string, input: unknown) {
  return transaction(async (tx) => {
    const { user, sessionId } = await own(tx, token);
    const d = registration.parse(input);
    const live = await tx.pushDevice.findFirst({
      where: { token: d.token, revokedAt: null },
      select: { id: true, userId: true },
    });
    const details = { sessionId, name: d.name, appVersion: d.appVersion };
    if (live?.userId === user.id) {
      await tx.pushDevice.update({
        where: { id: live.id },
        data: { ...details, seenAt: new Date() },
        select: { id: true },
      });
      return live.id;
    }
    // Somebody else used this phone before. Their messages must not arrive here any more.
    if (live)
      await tx.pushDevice.update({
        where: { id: live.id },
        data: { revokedAt: new Date(), revokedReason: "replaced" },
        select: { id: true },
      });
    const { id } = await tx.pushDevice.create({
      data: {
        ...details,
        userId: user.id,
        token: d.token,
        platform: d.platform,
      },
      select: { id: true },
    });
    return id;
  });
}
export function devices(token: string) {
  return transaction(async (tx) => {
    const { user, sessionId } = await own(tx, token);
    const rows = await tx.pushDevice.findMany({
      where: { userId: user.id, revokedAt: null, session: { revokedAt: null } },
      orderBy: { seenAt: "desc" },
    });
    return rows.map((d) => ({
      id: d.id,
      name: d.name || "Phone",
      platform: d.platform,
      seenAt: d.seenAt.toISOString(),
      current: d.sessionId === sessionId,
    }));
  });
}
// Without an id the phone of this session is removed.
export function removeDevice(
  token: string,
  input: unknown,
  reason = "removed",
) {
  const { id } = z.object({ id: z.uuid().optional() }).parse(input);
  return transaction(async (tx) => {
    const { user, sessionId } = await own(tx, token);
    await tx.pushDevice.updateMany({
      where: {
        userId: user.id,
        revokedAt: null,
        ...(id ? { id } : { sessionId }),
      },
      data: { revokedAt: new Date(), revokedReason: reason },
    });
  });
}
