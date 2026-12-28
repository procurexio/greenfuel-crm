"use server";
import { report } from "@/lib/server/errors";
import { RuleError } from "@/features/admin/schemas";
import { adminToken, submit } from "@/features/admin/server";
import { changeEmployee } from "@/features/employees/service";
import type { LinkResult } from "@/features/passwords/schemas";
import { invite, sendPasswordLink } from "@/features/passwords/service";
import { inviteToApp } from "@/features/releases/service";
export async function saveEmployee(data: FormData) {
  return submit("/administration/employees", async (token) => {
    // Employees choose their own password. One sent by a browser is ignored.
    data.delete("password");
    data.delete("repeat");
    const input = Object.fromEntries(data);
    const id = await changeEmployee(token, input);
    if (input.kind !== "create") return id;
    return id + "&invited=" + (await invite(token, id));
  });
}
export async function passwordLink(
  id: string,
  share: boolean,
): Promise<LinkResult> {
  const token = await adminToken("staff.manage");
  try {
    return await sendPasswordLink(token, { id, share });
  } catch (error) {
    if (error instanceof RuleError) return { error: error.message };
    report(error, "Password link");
    return { error: "No link was made. Refresh the page and try again." };
  }
}
export async function appInvite(
  id: string,
  action: string,
): Promise<{ message: string; link?: string }> {
  const token = await adminToken("staff.manage");
  try {
    const { message, link } = await inviteToApp(token, { id, action });
    return { message, link };
  } catch (error) {
    if (error instanceof RuleError) return { message: error.message };
    report(error, "App invitation");
    return { message: "No link was made. Refresh the page and try again." };
  }
}
