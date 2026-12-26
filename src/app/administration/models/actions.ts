"use server";
import { submit } from "@/features/admin/server";
import { changeModel } from "@/features/products/service";
export async function saveModel(data: FormData) {
  return submit("/administration/models", (token) =>
    changeModel(token, Object.fromEntries(data)),
  );
}
