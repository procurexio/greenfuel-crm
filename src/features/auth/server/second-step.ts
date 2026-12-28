import "server-only";
import {
  createHash,
  createHmac,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { RuleError } from "@/features/admin/schemas";
import { database } from "@/lib/server/database";
import { mailConfig, mailState } from "@/lib/server/email/config";
import { smtp } from "@/lib/server/email/transport";
import { codeMail } from "@/features/notifications/templates/email";
import * as repo from "./repository";
import { digestToken, issueSession } from "./session";
// The administrator and developers confirm every sign-in with a code from their mailbox.
export const codeMinutes = 10;
const guesses = 5;
const perQuarter = 5;
const sha = (v: string) => createHash("sha256").update(v).digest("hex");
// Keyed with the secret in the browser, so the stored value alone cannot be tried out.
const seal = (challenge: string, code: string) =>
  createHmac("sha256", challenge).update(code).digest("hex");
export type Deliver = (
  to: { displayName: string; email: string },
  code: string,
  id: string,
) => Promise<unknown>;
const mail: Deliver = async (to, code, id) => {
  if (mailState() !== "ready") {
    // Only on a developer's own PC, where email may be switched off.
    if (
      process.env.NODE_ENV === "production" ||
      (process.env.CRM_ENV ?? "development") !== "development"
    )
      throw Error("Email unavailable");
    console.info("Email is off. Sign-in code for " + to.email + ": " + code);
    return;
  }
  const config = mailConfig(process.env)!;
  await smtp(config).send(
    to.email,
    id,
    codeMail({ name: to.displayName, code, minutes: codeMinutes }),
  );
};
const open = { usedAt: null, voidedAt: null };
// Call only after the password was correct.
export async function sendCode(
  account: { id: string; passwordHash: string },
  deliver: Deliver = mail,
) {
  const challenge = issueSession();
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const { person, id } = await repo.transaction(async (tx) => {
    const person = await tx.appUser.findUniqueOrThrow({
      where: { id: account.id },
      select: { displayName: true, email: true },
    });
    if (!person.email)
      throw new RuleError(
        "This account has no email address for the sign-in code. Add one on the server.",
      );
    const now = Date.now();
    if (
      (await tx.signInCode.count({
        where: {
          userId: account.id,
          createdAt: { gt: new Date(now - 15 * 60_000) },
        },
      })) >= perQuarter
    )
      throw new RuleError(
        "Too many codes were requested. Wait 15 minutes and sign in again.",
      );
    // Only the newest code works.
    await tx.signInCode.updateMany({
      where: { userId: account.id, ...open },
      data: { voidedAt: new Date() },
    });
    const { id } = await tx.signInCode.create({
      data: {
        userId: account.id,
        challengeDigest: challenge.tokenDigest,
        codeDigest: seal(challenge.token, code),
        credentialDigest: sha(account.passwordHash),
        createdAt: new Date(now),
        expiresAt: new Date(now + codeMinutes * 60_000),
      },
      select: { id: true },
    });
    await repo.audit(tx, "session.code.sent", undefined, account.id);
    return { id, person: { ...person, email: person.email } };
  });
  try {
    await deliver(person, code, id);
  } catch (error) {
    // The code only. The message can contain addresses.
    console.warn(
      "Sign-in code was not sent",
      (error as { code?: string })?.code ?? "",
    );
    throw new RuleError(
      "The sign-in code could not be sent. Check the mail settings on the server.",
    );
  }
  return challenge.token;
}
const hide = (email: string) =>
  email.replace(/^(.).*(@.*)$/, (_, first, rest) => first + "•••" + rest);
// What the page shows. Null when the person must start again with the password.
export async function waiting(challenge?: string) {
  const digest = digestToken(challenge ?? "");
  if (!digest) return null;
  const row = await database().signInCode.findFirst({
    where: { challengeDigest: digest, ...open, expiresAt: { gt: new Date() } },
    select: { user: { select: { email: true } } },
  });
  return row?.user.email ? { sentTo: hide(row.user.email) } : null;
}
const again = "This code is no longer valid. Sign in again to get a new one.";
export async function confirmCode(challenge: string, input: string) {
  const digest = digestToken(challenge);
  const code = input.replace(/\s/g, "");
  if (!/^\d{6}$/.test(code))
    throw new RuleError("Enter the 6 numbers from the email.");
  // Counts the guess before looking at it, so parallel guesses gain nothing.
  const [row] = digest
    ? await database().$queryRaw<
        {
          id: string;
          userId: string;
          codeDigest: string;
          credentialDigest: string;
          attempts: number;
        }[]
      >`UPDATE sign_in_code SET attempts=attempts+1 WHERE challenge_digest=${digest} AND used_at IS NULL AND voided_at IS NULL AND expires_at>now() AND attempts<${guesses}
RETURNING id,user_id AS "userId",code_digest AS "codeDigest",credential_digest AS "credentialDigest",attempts`
    : [];
  if (!row) throw new RuleError(again);
  if (
    !timingSafeEqual(
      Buffer.from(row.codeDigest),
      Buffer.from(seal(challenge, code)),
    )
  ) {
    await repo.transaction((tx) =>
      repo.audit(tx, "session.code.wrong", undefined, row.userId),
    );
    const left = guesses - row.attempts;
    throw new RuleError(
      left
        ? "That code is not correct. " +
            left +
            (left === 1 ? " try left." : " tries left.")
        : "Too many wrong codes. Sign in again to get a new one.",
    );
  }
  const session = issueSession();
  await repo.transaction(async (tx) => {
    const spent = await tx.signInCode.updateMany({
      where: { id: row.id, ...open },
      data: { usedAt: new Date() },
    });
    const account = await tx.appUser.findUniqueOrThrow({
      where: { id: row.userId },
      select: { loginKey: true, passwordHash: true },
    });
    if (
      !spent.count ||
      // The password was changed since the first step.
      sha(account.passwordHash) !== row.credentialDigest ||
      !(await repo.persistSession(
        tx,
        row.userId,
        account.loginKey,
        account.passwordHash,
        session.tokenDigest,
        session.expiresAt,
      ))
    )
      throw new RuleError(again);
    await repo.audit(tx, "session.login", row.userId);
  });
  return session.token;
}
export async function resendCode(challenge: string, deliver?: Deliver) {
  const digest = digestToken(challenge);
  const row =
    digest &&
    (await database().signInCode.findFirst({
      where: {
        challengeDigest: digest,
        ...open,
        expiresAt: { gt: new Date() },
      },
      select: {
        createdAt: true,
        credentialDigest: true,
        user: { select: { id: true, passwordHash: true } },
      },
    }));
  if (!row || sha(row.user.passwordHash) !== row.credentialDigest)
    throw new RuleError(again);
  if (Date.now() - row.createdAt.getTime() < 30_000)
    throw new RuleError(
      "A code was sent a moment ago. Check your inbox and spam folder first.",
    );
  return sendCode(row.user, deliver);
}
