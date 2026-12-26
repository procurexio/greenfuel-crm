"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { cookieName } from "@/features/auth/server/config";
import { RuleError } from "@/features/admin/schemas";
import { saveVisit } from "@/features/field-visits/service";
export async function submitVisit(data: FormData) {
  let id;
  try {
    id = await saveVisit(
      (await cookies()).get(cookieName)?.value ?? "",
      Object.fromEntries(data),
    );
  } catch (e) {
    if (e instanceof RuleError) return e.message;
    if (e instanceof ZodError)
      return e.issues
        .map((i) => i.path.join(".") + " — " + i.message)
        .join(" ");
    return "Could not save. Refresh to check the current assignment and visit.";
  }
  revalidatePath("/complaints");
  revalidatePath("/my-complaints");
  redirect("/my-complaints?id=" + id);
}
