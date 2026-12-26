"use server";
import { submit } from "@/features/admin/server";
import { changeUnit } from "@/features/product-units/service";
export async function saveUnit(data: FormData) {
  return submit("/administration/units", (token) =>
    changeUnit(
      token,
      Object.fromEntries([...data].filter(([k]) => !k.startsWith("$ACTION_"))),
    ),
  );
}
