import "server-only";
import { z } from "zod";
import {
  endSessions,
  liveSessions,
  ownProfile,
  sessionOwner,
  transaction,
  audit,
} from "../auth/server/repository";
import { requireAccess } from "../auth/server/policy";
import { digestToken } from "../auth/server/session";
export function account(token: string) {
  return transaction(async (tx) => {
    const digest = digestToken(token);
    const user = digest ? await sessionOwner(digest, tx) : null;
    requireAccess(user && digest);
    const sessions = await liveSessions(tx, user.id);
    return {
      user,
      profile: await ownProfile(tx, user.id),
      sessions: sessions.map(({ tokenDigest, ...s }) => ({
        ...s,
        current: tokenDigest === digest,
      })),
    };
  });
}
// Ends one other session, or all of them. The session in use ends only through sign-out.
export function endOtherSessions(token: string, input: unknown) {
  const { id } = z.object({ id: z.uuid().optional() }).parse(input);
  return transaction(async (tx) => {
    const digest = digestToken(token);
    const user = digest ? await sessionOwner(digest, tx) : null;
    requireAccess(user && digest);
    if (await endSessions(tx, user.id, digest, id))
      await audit(tx, "session.ended.own", user.id, user.id);
  });
}
