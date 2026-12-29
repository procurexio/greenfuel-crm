import "server-only";
import { z } from "zod";
import { mailConfig, mailState } from "@/lib/server/email/config";
import { smtp } from "@/lib/server/email/transport";
import { allowance } from "@/lib/server/allowance";
import { limit } from "@/lib/server/limit";
import { database } from "@/lib/server/database";
import { RuleError, size } from "../admin/schemas";
import { loginSchema } from "../auth/schemas";
import { hashPassword } from "../auth/server/password";
import {
  audit,
  credentials,
  globalRole,
  newLink,
  redeemLink,
  transaction,
} from "../auth/server/repository";
import { bucket, directoryActor } from "../auth/server/service";
import { digestToken, issueSession } from "../auth/server/session";
import { requireWholeAccount } from "../employees/service";
import { passwordMail } from "../notifications/templates/email";
import {
  awaitingFirstPassword,
  choice,
  hours,
  mailAudit,
  mailReasons,
  type LinkResult,
  type MailOutcome,
} from "./schemas";
const path = (token: string) => "/set-password?token=" + token;
type Person = { displayName: string; loginKey: string; email: string | null };
export { mailState };
export const mailReady = () => mailState() === "ready";
// Sent at once, not through the outbox, so the link itself is never stored.
async function send(
  person: Person,
  link: {
    id: string;
    token: string;
    purpose: "invite" | "reset";
    life: number;
  },
): Promise<MailOutcome> {
  if (!person.email) return "none";
  const state = mailState();
  if (state !== "ready") return state;
  try {
    const config = mailConfig(process.env)!;
    await smtp(config).send(
      person.email,
      link.id,
      passwordMail({
        name: person.displayName,
        loginKey: person.loginKey,
        purpose: link.purpose,
        hours: link.life,
        link: new URL(path(link.token), config.APP_URL).href,
      }),
    );
    return "sent";
  } catch (error) {
    // The code only. The message can contain addresses.
    const { code } = (error ?? {}) as { code?: string };
    console.warn("Password email was not accepted", code ?? "");
    return code === "EAUTH" ? "login" : "failed";
  }
}
// Every attempt is on record, so nobody has to guess whether an email went out.
async function deliver(
  person: Person & { id: string },
  link: Parameters<typeof send>[1],
  actorId?: string,
  plantId?: string,
) {
  const outcome = await send(person, link);
  if (outcome !== "none")
    await transaction((tx) =>
      audit(tx, mailAudit + outcome, actorId, person.id, plantId),
    );
  return outcome;
}
function fresh(life: number) {
  const { token, tokenDigest } = issueSession();
  return {
    token,
    tokenDigest,
    expiresAt: new Date(Date.now() + life * 3_600_000),
  };
}
// Invites someone who never chose a password, or resets one that was forgotten.
// Without email the administrator receives the link to pass on. It still works only once.
export async function sendPasswordLink(
  token: string,
  input: unknown,
): Promise<LinkResult> {
  const { id, share } = z
    .object({ id: z.uuid(), share: z.boolean().default(false) })
    .parse(input);
  await limit("link", token, 15);
  const made = await transaction(async (tx) => {
    const { actor, user, plantId } = await requireWholeAccount(tx, token, id);
    const links = await tx.passwordLink.findMany({
      where: { userId: id },
      select: { purpose: true, usedAt: true },
    });
    const purpose = awaitingFirstPassword(links) ? "invite" : "reset";
    const life = hours[purpose];
    const { token: secret, ...data } = fresh(life);
    const link = await newLink(tx, {
      ...data,
      userId: id,
      createdBy: actor.id,
      purpose,
    });
    await audit(tx, "employee.password." + purpose, actor.id, id, plantId);
    return {
      actor,
      plantId,
      user,
      link: { id: link.id, token: secret, purpose, life },
    } as const;
  });
  const { actor, plantId, user, link } = made;
  const shared = { path: path(link.token), hours: link.life };
  if (share) return shared;
  const outcome = await deliver(user, link, actor.id, plantId);
  return outcome === "sent"
    ? { sentTo: user.email!, hours: link.life }
    : { ...shared, reason: mailReasons[outcome] };
}
// The first link of a new account is always an invitation.
export async function invite(token: string, id: string) {
  const { actor, plantId, user, secret, link } = await transaction(
    async (tx) => {
      const { actor, user, plantId } = await requireWholeAccount(tx, token, id);
      const { token: secret, ...data } = fresh(hours.invite);
      const link = await newLink(tx, {
        ...data,
        userId: id,
        createdBy: actor.id,
        purpose: "invite",
      });
      await audit(tx, "employee.password.invite", actor.id, id, plantId);
      return { actor, plantId, user, secret, link };
    },
  );
  return deliver(
    user,
    {
      id: link.id,
      token: secret,
      purpose: "invite",
      life: hours.invite,
    },
    actor.id,
    plantId,
  );
}
// Never reveals whether an account exists. The caller answers before this runs.
export async function forgot(input: unknown) {
  const parsed = loginSchema.shape.loginKey.safeParse(input);
  if (!parsed.success || !mailReady()) return;
  if (!(await allowance("forgot", 30))) return;
  const account = await credentials(parsed.data);
  if (!account || !(await allowance("forgot-" + bucket(account.id), 2))) return;
  const made = await transaction(async (tx) => {
    const user = await tx.appUser.findFirst({
      where: {
        id: account.id,
        active: true,
        email: { not: null },
        // Their sign-in code goes to the same mailbox, so a link there would undo the second step.
        // They get a new password on the server. The page does not say so to a stranger.
        memberships: { none: globalRole },
      },
      select: { id: true, displayName: true, loginKey: true, email: true },
    });
    if (!user) return null;
    const { token, ...data } = fresh(hours.self);
    const link = await newLink(tx, {
      ...data,
      userId: account.id,
      purpose: "reset",
    });
    await audit(tx, "employee.password.forgot", undefined, account.id);
    return { user, id: link.id, token };
  });
  if (made)
    await deliver(made.user, {
      id: made.id,
      token: made.token,
      purpose: "reset",
      life: hours.self,
    });
}
export async function linkOwner(token: unknown) {
  const digest = digestToken(String(token ?? ""));
  if (!digest) return null;
  const link = await database().passwordLink.findFirst({
    where: {
      tokenDigest: digest,
      usedAt: null,
      voidedAt: null,
      expiresAt: { gt: new Date() },
      user: { active: true },
    },
    select: {
      purpose: true,
      user: { select: { displayName: true, loginKey: true, email: true } },
    },
  });
  return link && { ...link.user, invited: link.purpose === "invite" };
}
// For the notifications page: what happened to recent password emails.
export function passwordMails(token: string, input?: unknown) {
  const page = z.coerce.number().int().min(1).max(10000).catch(1).parse(input);
  return transaction(async (tx) => {
    const { scope } = await directoryActor(token, "complaints.read", tx);
    const rows = await tx.auditEvent.findMany({
      where: {
        action: { startsWith: mailAudit },
        ...(!scope.global && { plantId: { in: scope.ids } }),
      },
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * size,
      take: size + 1,
      select: {
        id: true,
        action: true,
        occurredAt: true,
        subject: { select: { displayName: true } },
        actor: { select: { displayName: true } },
      },
    });
    return {
      page,
      more: rows.length > size,
      rows: rows.slice(0, size).map((r) => ({
        id: r.id,
        at: r.occurredAt,
        to: r.subject?.displayName,
        by: r.actor?.displayName ?? "Forgot password page",
        outcome: r.action.slice(mailAudit.length) as MailOutcome,
      })),
    };
  });
}
const expired = "This link has expired or was already used. Ask for a new one.";
export async function choosePassword(input: unknown) {
  const { token, password, repeat } = choice.parse(input);
  if (password !== repeat) throw new RuleError("The passwords do not match.");
  await limit("choose", token, 10);
  await limit("choose", "everyone", 120);
  // Check the link before the costly hash.
  const owner = await linkOwner(token);
  if (!owner) throw new RuleError(expired);
  const verifier = await hashPassword(password);
  const id = await transaction(async (tx) => {
    const id = await redeemLink(tx, digestToken(token)!, verifier);
    if (!id) throw new RuleError(expired);
    await audit(tx, "employee.password.chosen", id, id);
    return id;
  });
  return { id, invited: owner.invited };
}
