import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { allowance } from "@/lib/server/allowance";
import { database } from "@/lib/server/database";
import { mailConfig, mailState } from "@/lib/server/email/config";
import { smtp } from "@/lib/server/email/transport";
import { limit } from "@/lib/server/limit";
import { roleNames } from "@/config/roles";
import { RuleError } from "../admin/schemas";
import { permits, requireAccess } from "../auth/server/policy";
import {
  audit,
  transaction,
  type Transaction,
} from "../auth/server/repository";
import { administrator } from "../auth/server/service";
import { digestToken, issueSession } from "../auth/server/session";
import { requireWholeAccount } from "../employees/service";
import { appMail } from "../notifications/templates/email";
import { mailReasons } from "../passwords/schemas";
import { buildSize, openBuild } from "./files";
export const inviteDays = 7;
export const platforms = ["android", "ios"] as const;
export type Platform = (typeof platforms)[number];
async function owner(tx: Transaction, token: string) {
  const actor = await administrator(token, tx);
  requireAccess(permits(actor, "settings.manage"));
  return actor;
}
export function releases(token: string) {
  return transaction(async (tx) => {
    await owner(tx, token);
    return tx.appRelease.findMany({
      orderBy: [{ platform: "asc" }, { build: "desc" }],
      take: 50,
    });
  });
}
const command = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    platform: z.enum(platforms),
    version: z
      .string()
      .trim()
      .regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/),
    build: z.coerce.number().int().min(1).max(2_000_000_000),
    notes: z.string().trim().min(1).max(2000),
    source: z.string().trim().min(1).max(1000),
  }),
  z.object({ action: z.literal("publish"), id: z.uuid() }),
  z.object({ action: z.literal("withdraw"), id: z.uuid() }),
  z.object({
    action: z.literal("minimum"),
    id: z.uuid(),
    minimumBuild: z.coerce.number().int().min(1),
    approved: z.literal("yes"),
  }),
]);
export async function changeRelease(token: string, input: unknown) {
  const cmd = command.parse(input);
  const { APP_URL } = process.env;
  if (cmd.action === "create") {
    if (cmd.platform === "ios" && !/^https:\/\//.test(cmd.source))
      throw new RuleError("Enter the https link of the iOS installation page.");
    if (cmd.platform === "android" && (await buildSize(cmd.source)) === null)
      throw new RuleError(
        "This file is not in the releases folder of the server. Copy the signed APK there first, then enter its file name.",
      );
  }
  return transaction(async (tx) => {
    const actor = await owner(tx, token);
    if (cmd.action === "create") {
      const { id } = await tx.appRelease.create({
        data: {
          platform: cmd.platform,
          version: cmd.version,
          build: cmd.build,
          notes: cmd.notes,
          createdBy: actor.id,
          ...(cmd.platform === "ios"
            ? { url: cmd.source }
            : { file: cmd.source }),
        },
        select: { id: true },
      });
      await audit(tx, "release.create", actor.id);
      return id;
    }
    const { id } = cmd;
    const r = await tx.appRelease.findUniqueOrThrow({ where: { id } });
    if (cmd.action === "publish") {
      if (r.publishedAt && !r.withdrawnAt)
        throw new RuleError("This build is already published.");
      if (
        r.platform === "android" &&
        !/^https:/.test(APP_URL ?? "") &&
        process.env.CRM_ENV === "production"
      )
        throw new RuleError("Set APP_URL to the https address first.");
      await tx.appRelease.update({
        where: { id },
        data: { publishedAt: new Date(), withdrawnAt: null },
        select: { id: true },
      });
    } else if (cmd.action === "withdraw") {
      if (!r.publishedAt || r.withdrawnAt)
        throw new RuleError("This build is not published.");
      await tx.appRelease.update({
        where: { id },
        data: { withdrawnAt: new Date() },
        select: { id: true },
      });
    } else {
      if (cmd.minimumBuild > r.build)
        throw new RuleError(
          "The minimum build cannot be higher than this build.",
        );
      await tx.appRelease.update({
        where: { id },
        data: { minimumBuild: cmd.minimumBuild },
        select: { id: true },
      });
    }
    await audit(tx, "release." + cmd.action, actor.id);
    return id;
  });
}
// The newest published build. Withdrawing it brings the one before back.
export function currentRelease(platform: Platform) {
  return database().appRelease.findFirst({
    where: { platform, publishedAt: { not: null }, withdrawnAt: null },
    orderBy: { build: "desc" },
  });
}
const path = (token: string) => "/install?token=" + token;
const address = (token: string) => {
  const origin = process.env.APP_URL ?? "";
  return URL.canParse(path(token), origin)
    ? new URL(path(token), origin).href
    : path(token);
};
const revokeOpen = (tx: Transaction, userId: string) =>
  tx.appInvite.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
async function newInvite(
  tx: Transaction,
  userId: string,
  createdBy: string,
  life: number,
) {
  const { token, tokenDigest } = issueSession();
  await tx.appInvite.create({
    data: {
      userId,
      createdBy,
      tokenDigest,
      expiresAt: new Date(Date.now() + life),
    },
    select: { id: true },
  });
  return token;
}
// Emails stay off until GreenFuel approves them. Until then the administrator gets the link to pass on.
export const invitesOn = () => process.env.APP_INVITES_ENABLED === "true";
export async function inviteToApp(
  token: string,
  input: unknown,
): Promise<{ id: string; link?: string; message: string }> {
  const { id, action } = z
    .object({
      id: z.uuid(),
      action: z.enum(["app-email", "app-share", "app-revoke"]),
    })
    .parse(input);
  await limit("link", token, 15);
  const made = await transaction(async (tx) => {
    const { actor, user, plantId } = await requireWholeAccount(tx, token, id);
    // Only the newest link works.
    await revokeOpen(tx, id);
    await audit(
      tx,
      "employee.app." + (action === "app-revoke" ? "revoke" : "invite"),
      actor.id,
      id,
      plantId,
    );
    if (action === "app-revoke") return null;
    const secret = await newInvite(tx, id, actor.id, inviteDays * 86_400_000);
    return { actor, user, plantId, secret };
  });
  if (!made) return { id, message: "The installation link no longer works." };
  const link = address(made.secret);
  if (action === "app-share")
    return {
      id,
      link,
      message:
        "Works for " + inviteDays + " days. Send it only to this employee.",
    };
  const reason = !invitesOn()
    ? "App invitation emails are switched off until they are approved."
    : !made.user.email
      ? mailReasons.none
      : mailState() !== "ready"
        ? mailReasons[mailState() as "off" | "wrong"]
        : null;
  if (reason)
    return { id, link, message: reason + " Pass on this link instead." };
  const config = mailConfig(process.env)!;
  const [android, ios] = await Promise.all(platforms.map(currentRelease));
  let sent = true;
  try {
    await smtp(config).send(
      made.user.email!,
      randomUUID(),
      appMail({
        name: made.user.displayName,
        loginKey: made.user.loginKey,
        role: made.user.memberships.map((m) => roleNames[m.role]).join(", "),
        link,
        days: inviteDays,
        web: new URL("/login", config.APP_URL).href,
        android: android?.version,
        ios: ios?.version,
      }),
    );
  } catch (error) {
    sent = false;
    // The code only. The message can contain addresses.
    console.warn(
      "App invitation was not accepted",
      (error as { code?: string })?.code ?? "",
    );
  }
  await transaction((tx) =>
    audit(
      tx,
      "employee.app.mail." + (sent ? "sent" : "failed"),
      made.actor.id,
      id,
      made.plantId,
    ),
  );
  return sent
    ? { id, message: "Sent to " + made.user.email + "." }
    : { id, link, message: mailReasons.failed + " Pass on this link instead." };
}
// The next step of someone who has just chosen a first password. Nothing to install, no link.
export async function firstInstall(userId: string) {
  const found = await Promise.all(platforms.map(currentRelease));
  if (!found.some(Boolean)) return null;
  const secret = await transaction((tx) =>
    newInvite(tx, userId, userId, inviteDays * 86_400_000),
  );
  return path(secret) + "&step=app";
}
export const appOffered = async () =>
  (await Promise.all(platforms.map(currentRelease))).some(Boolean);
async function invitation(token: unknown) {
  const digest = digestToken(String(token ?? ""));
  if (!digest) return null;
  // One link can be tried only so often, whoever holds it.
  if (!(await allowance("install-" + digest.slice(0, 4), 30))) return null;
  return database().appInvite.findFirst({
    where: {
      tokenDigest: digest,
      revokedAt: null,
      expiresAt: { gt: new Date() },
      user: { active: true },
    },
    select: {
      expiresAt: true,
      user: { select: { displayName: true, loginKey: true } },
    },
  });
}
export async function installPage(token: unknown) {
  const found = await invitation(token);
  if (!found) return null;
  const [android, ios] = await Promise.all(platforms.map(currentRelease));
  return { ...found, android, ios };
}
export async function androidBuild(token: unknown) {
  if (!(await invitation(token))) return null;
  const release = await currentRelease("android");
  const build = release?.file ? await openBuild(release.file) : null;
  return build && { ...build, name: release!.file! };
}
const check = z.object({
  platform: z.enum(platforms),
  build: z.coerce.number().int().min(0).catch(0),
  link: z.literal("1").optional(),
});
export async function updateCheck(
  token: string,
  userId: string,
  input: unknown,
) {
  const { platform, build, link } = check.parse(input);
  const latest = await currentRelease(platform);
  const available = !!latest && latest.build > build;
  let installUrl: string | null = null;
  if (available && link) {
    await limit("link", token, 15);
    // Fifteen minutes are enough to open the page that is already on the way.
    const secret = await transaction((tx) =>
      newInvite(tx, userId, userId, 15 * 60_000),
    );
    installUrl = address(secret);
  }
  return {
    latest: latest && {
      version: latest.version,
      build: latest.build,
      notes: latest.notes,
      publishedAt: latest.publishedAt!.toISOString(),
    },
    available,
    required:
      !!latest && latest.minimumBuild > 1 && build < latest.minimumBuild,
    installUrl,
  };
}
