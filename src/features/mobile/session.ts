import "server-only";
import { navigation } from "@/config/navigation";
import { roleNames } from "@/config/roles";
import { database } from "@/lib/server/database";
import { account } from "../account/service";
import type { Identity } from "../auth/identity";
import { permits } from "../auth/server/policy";
import { currentEmployee } from "../auth/server/service";
import { digestToken } from "../auth/server/session";
import { RuleError } from "../admin/schemas";
import { directoryKinds } from "./directory";
import { devices } from "../push/devices";
import { usedApp } from "../onboarding/service";
import type { Account, Area, Session, SignedIn } from "./contract";
const pages: Record<string, Area> = {
  "/my-complaints": "my-complaints",
  "/calendar": "calendar",
  "/returns": "returns",
  "/incoming": "incoming",
  "/complaints": "complaints",
  "/complaints/pending": "pending",
  "/complaints/rtp": "approvals",
  "/reports": "reports",
  "/notifications": "mail",
  "/activity": "activity",
};
export async function describeSession(
  token: string,
  user: Identity,
): Promise<Session> {
  const digest = digestToken(token)!;
  const { expiresAt } = await database().authSession.findUniqueOrThrow({
    where: { tokenDigest: digest },
    select: { expiresAt: true },
  });
  // One menu for web and app: what the web shows this person decides what the app shows.
  const areas: Area[] = navigation(user).flatMap((p) => pages[p.href] ?? []);
  if (areas.includes("complaints")) areas.push("overview");
  if (permits(user, "settings.manage")) areas.push("releases");
  areas.push(...(await directoryKinds(token)));
  const [{ role }] = user.grants;
  return {
    user: {
      id: user.id,
      name: user.displayName,
      role,
      roleName: roleNames[role],
      plants: user.grants.flatMap((g) =>
        g.plantId ? [{ id: g.plantId, name: g.plantName ?? "" }] : [],
      ),
    },
    expiresAt: expiresAt.toISOString(),
    areas,
  };
}
export async function signedIn(token: string): Promise<SignedIn> {
  const user = await currentEmployee(token);
  if (!user) throw new RuleError("Sign in again.");
  await usedApp(user.id);
  return { token, session: await describeSession(token, user) };
}
export async function myAccount(token: string): Promise<Account> {
  const { user, profile, sessions } = await account(token);
  const [{ role }] = user.grants;
  return {
    name: user.displayName,
    loginId: profile.loginKey,
    email: profile.email,
    role: roleNames[role],
    plants: user.grants.flatMap((g) => (g.plantName ? [g.plantName] : [])),
    since: profile.createdAt.toISOString(),
    sessions: sessions.map((s) => ({
      id: s.id,
      current: s.current,
      since: s.createdAt.toISOString(),
      expiresAt: s.expiresAt.toISOString(),
    })),
    devices: await devices(token),
  };
}
