"use server";
import { adminToken, submit } from "@/features/admin/server";
import { managePortal } from "@/features/dealer-intake/manage";
export async function updatePortal(form: FormData) {
  return submit("/administration/dealers", (token) => {
    if (form.get("action") === "view") throw Error();
    return managePortal(token, Object.fromEntries(form));
  });
}
export async function preview(id: string, plantId: string, current: string) {
  const token = await adminToken("dealers.manage");
  try {
    return await managePortal(token, { id, plantId, current, action: "view" });
  } catch {
    return null;
  }
}
