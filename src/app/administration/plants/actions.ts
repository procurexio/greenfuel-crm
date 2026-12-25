"use server";
import { submit } from "@/features/admin/server";
import { changePlant } from "@/features/plants/service";
export async function savePlant(data: FormData) {
  return submit("/administration/plants", (token) =>
    changePlant(token, Object.fromEntries(data)),
  );
}
