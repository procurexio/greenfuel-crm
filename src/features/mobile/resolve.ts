import "server-only";
import { z } from "zod";
import { Missing } from "@/lib/server/api";
import { caseHref, caseSelect, caseWhere } from "../cases/access";
import { person } from "../cases/service";
import { transaction } from "../auth/server/repository";
import { lookup } from "../complaints/repository";
import { sendPasswordLink } from "../passwords/service";
import { papers } from "../print/schemas";
import { availablePapers } from "../print/service";
import { inviteToApp } from "../releases/service";
import type { Case, CustomerMatch, Saved, Target, UnitMatch } from "./contract";
import { adminCase, approvalTarget } from "./admin";
import { target } from "./base";
import { engineerCase } from "./engineer";
import { operationCase } from "./operations";
async function findCase(
  token: string,
  desk: string,
  input: string,
): Promise<Case> {
  const id = z.uuid().parse(input);
  switch (desk) {
    case "Engineer":
      return engineerCase(token, id);
    case "Admin":
      return adminCase(token, id);
    case "Approval":
      return adminCase(token, await approvalTarget(token, id));
    case "Team":
      return operationCase(token, id, false);
    case "BRC":
      return operationCase(token, id, true);
  }
  throw new Missing();
}
export async function openCase(
  token: string,
  desk: string,
  input: string,
): Promise<Case> {
  const found = await findCase(token, desk, input);
  return {
    ...found,
    papers: (await availablePapers(token, found.work.id)).map((kind) => ({
      kind,
      title: papers[kind],
    })),
  };
}
export async function noticeTarget(token: string, input: string) {
  const id = z.uuid().parse(input);
  const found: Target | null = await transaction(async (tx) => {
    const actor = await person(tx, token);
    const notice = await tx.notice.findFirst({
      where: { id, userId: actor.id, complaint: caseWhere(actor) },
      select: { id: true, readAt: true, complaint: { select: caseSelect } },
    });
    if (!notice) return null;
    if (!notice.readAt)
      await tx.notice.updateMany({
        where: { id, userId: actor.id, readAt: null },
        data: { readAt: new Date() },
      });
    return target(caseHref(actor, notice.complaint));
  });
  if (!found) throw new Missing();
  return found;
}
export async function lookupMatches(
  token: string,
  query: Record<string, string>,
): Promise<{
  customers: CustomerMatch[];
  unit: UnitMatch | null;
  more: boolean;
}> {
  const f = z
    .object({
      plantId: z.uuid(),
      kind: z.enum(["customer", "unit"]),
      q: z.string(),
      page: z.coerce.number().default(1),
    })
    .parse(query);
  const d = await lookup(token, f.plantId, f.kind, f.q, f.page);
  return {
    more: d.more,
    customers: d.customers.map((c) => ({
      id: c.id,
      name: c.name,
      code: c.code,
      phone: c.phone ?? "",
      email: c.email ?? "",
      address: c.address ?? "",
      city: c.city ?? "",
      postalCode: c.postalCode ?? "",
      stateId: c.stateId ?? "",
    })),
    unit: d.unit && {
      id: d.unit.id,
      serial: d.unit.serialCanonical,
      model: d.unit.model.name + " (" + d.unit.model.code + ")",
      invoiceRef: d.unit.invoiceRef ?? "",
      purchaseDate: d.unit.purchaseDate?.toISOString().slice(0, 10) ?? "",
    },
  };
}
export async function employeeLink(
  token: string,
  body: Record<string, unknown>,
): Promise<Saved> {
  const id = z.uuid().parse(body.id);
  if (String(body.action).startsWith("app-")) return inviteToApp(token, body);
  const share = z.enum(["password-email", "password-share"]).parse(body.action);
  const result = await sendPasswordLink(token, {
    id,
    share: share === "password-share",
  });
  if ("error" in result) return { id, message: result.error };
  if ("sentTo" in result)
    return { id, message: "Sent to " + result.sentTo + "." };
  const origin = process.env.APP_URL ?? "";
  return {
    id,
    link: URL.canParse(result.path, origin)
      ? new URL(result.path, origin).href
      : result.path,
    message:
      (result.reason ? result.reason + " " : "") +
      "The link works once, for " +
      result.hours +
      " hours. Send it only to this employee.",
  };
}
