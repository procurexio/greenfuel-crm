import "server-only";
import { report } from "@/lib/server/errors";
import { database } from "@/lib/server/database";
import { stamp } from "@/lib/time";
import type { Identity } from "../auth/identity";
import { requireAccess } from "../auth/server/policy";
import { currentEmployee } from "../auth/server/service";
import { awaitingFirstPassword, invitation } from "../passwords/schemas";
import { guides, type Guide } from "./guide";
export type Welcome = Guide & { name: string };
// Shown until the person confirms it once, on the web or in the app.
export async function welcomeFor(user: Identity): Promise<Welcome | null> {
  const guide = user.grants[0] && guides[user.grants[0].role];
  if (!guide) return null;
  const row = await database().onboarding.findUnique({
    where: { userId: user.id },
    select: { welcomedAt: true },
  });
  return row?.welcomedAt ? null : { name: user.displayName, ...guide };
}
export async function finishWelcome(token: string) {
  const user = await currentEmployee(token);
  requireAccess(user);
  await record(user.id, "welcomedAt");
}
// Only the first time counts.
async function record(userId: string, what: "appAt" | "welcomedAt") {
  const db = database();
  await db.onboarding.createMany({ data: { userId }, skipDuplicates: true });
  await db.onboarding.updateMany({
    where: { userId, [what]: null },
    data: { [what]: new Date() },
  });
}
// Never in the way of signing in.
export const usedApp = (userId: string) =>
  record(userId, "appAt").catch((e) => report(e, "First app sign-in"));
export type Step = {
  title: string;
  state: "done" | "current" | "problem" | "open";
  text: string;
};
// How far a new employee has come. Read from what happened, never ticked off by hand.
export function progress(e: {
  createdAt: Date;
  email: string | null;
  passwordLinks: (Parameters<typeof invitation>[0][number] & {
    createdAt: Date;
  })[];
  sessions: { createdAt: Date }[];
  onboarding: { appAt: Date | null } | null;
}): Step[] {
  const invited = invitation(e.passwordLinks);
  const chosen = !awaitingFirstPassword(e.passwordLinks);
  const used = e.passwordLinks
    .flatMap((l) => (l.usedAt ? [l.usedAt] : []))
    .sort((a, b) => a.getTime() - b.getTime())
    .at(0);
  const first = e.sessions.at(0)?.createdAt;
  const app = e.onboarding?.appAt;
  const live = e.passwordLinks.find((l) => !l.voidedAt && !l.usedAt);
  return [
    { title: "Account created", state: "done", text: stamp(e.createdAt) },
    {
      title: "Password chosen",
      state: chosen ? "done" : invited === "open" ? "current" : "problem",
      text: chosen
        ? used
          ? stamp(used)
          : "Done"
        : invited === "open"
          ? "Invited. The link works until " + stamp(live!.expiresAt)
          : "The invitation has expired. Send it again.",
    },
    {
      title: "First sign-in",
      state: first ? "done" : chosen ? "current" : "open",
      text: first ? stamp(first) : "Not yet",
    },
    {
      title: "Mobile app",
      state: app ? "done" : first ? "current" : "open",
      text: app ? "First used " + stamp(app) : "Not used yet",
    },
  ];
}
// One short word for lists.
export function accountState(u: {
  passwordLinks: Parameters<typeof invitation>[0];
  sessions: { createdAt: Date }[];
}) {
  const invited = invitation(u.passwordLinks);
  if (invited !== "done")
    return invited === "open" ? "Invited" : "Invitation expired";
  const last = u.sessions[0]?.createdAt;
  return last ? "Last in " + stamp(last).split(",")[0] : "Not signed in yet";
}
