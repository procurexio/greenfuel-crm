import "server-only";
import { randomUUID } from "node:crypto";
import { mailConfig, mailState } from "@/lib/server/email/config";
import { smtp } from "@/lib/server/email/transport";
import { addressMail } from "../notifications/templates/email";
// Tells the old address, so a mailbox cannot be swapped without its owner noticing.
export async function tellOldAddress(name: string, address: string) {
  if (mailState() !== "ready") return;
  try {
    await smtp(mailConfig(process.env)!).send(
      address,
      randomUUID(),
      addressMail({ name }),
    );
  } catch (error) {
    console.warn(
      "Address change email was not accepted",
      (error as { code?: string })?.code ?? "",
    );
  }
}
