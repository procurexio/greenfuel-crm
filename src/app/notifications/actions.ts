"use server";
import { adminToken } from "@/features/admin/server";
import { changeMail } from "@/features/notifications/server/management";
import { revalidatePath } from "next/cache";
export async function update(form: FormData) {
  const token = await adminToken("complaints.read");
  try {
    await changeMail(token, Object.fromEntries(form));
  } catch {
    return "Unable to change delivery. Check access, event settings and current recipient eligibility.";
  }
  revalidatePath("/notifications");
  return "";
}
