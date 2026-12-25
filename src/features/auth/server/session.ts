import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { sessionSeconds } from "./config";
import type { Identity } from "../identity";

export function digestToken(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return createHash("sha256").update(token).digest("hex");
}
export function issueSession() {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenDigest: digestToken(token)!,
    expiresAt: new Date(Date.now() + sessionSeconds * 1000),
  };
}
export function resolveIdentity(
  session: { expiresAt: Date; revokedAt: Date | null; user: Identity } | null,
  now = Date.now(),
) {
  if (
    !session ||
    session.revokedAt !== null ||
    !(session.expiresAt.getTime() > now) ||
    !session.user.active ||
    !session.user.grants.length
  )
    return null;
  return session.user;
}
