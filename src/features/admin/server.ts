import { report } from "@/lib/server/errors";
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { cookieName } from "@/features/auth/server/config";
import { viewer } from "@/features/auth/server/viewer";
import {
  permits,
  directoryScope,
  type DirectoryPermission,
} from "@/features/auth/server/policy";
import { RuleError } from "./schemas";
export async function adminToken(permission?: DirectoryPermission) {
  const user = await viewer();
  if (!user) redirect("/login");
  if (
    permission
      ? !directoryScope(user, permission)
      : !permits(user, "access.manage")
  )
    redirect("/");
  return (await cookies()).get(cookieName)!.value;
}
export async function submit(
  path: string,
  work: (token: string) => Promise<string>,
) {
  const token = await adminToken(
    path === "/administration/units"
      ? "units.manage"
      : path === "/administration/employees"
        ? "staff.manage"
        : path === "/administration/customers"
          ? "customers.manage"
          : path === "/administration/dealers"
            ? "dealers.manage"
            : undefined,
  );
  let id;
  try {
    id = await work(token);
  } catch (error) {
    if (error instanceof RuleError) return error.message;
    if (error instanceof ZodError)
      return (
        "Check these fields: " +
        [...new Set(error.issues.map((i) => i.path.join(" ") || "form"))].join(
          ", ",
        )
      );
    if (
      path === "/administration/units" &&
      (error as { code?: string })?.code === "P2002"
    )
      return "This serial is already registered. Contact IT for verification.";
    if ((error as { code?: string })?.code === "P2002")
      return "This code, login or membership is already in use.";
    report(error, "Save " + path);
    return "Could not save. Check your access and refresh the page.";
  }
  revalidatePath(path);
  redirect(id ? path + "?id=" + id : path);
}
