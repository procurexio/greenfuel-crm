"use server";
import { submit } from "@/features/admin/server";
import { geography, type Geography } from "@/features/geography/schemas";
import { changePlace } from "@/features/geography/service";
export async function savePlace(type: Geography, data: FormData) {
  const path = "/administration/" + geography.parse(type) + "s";
  return submit(path, (token) =>
    changePlace(
      token,
      type,
      Object.fromEntries(
        Array.from(data).filter(([key]) => !key.startsWith("$ACTION_")),
      ),
    ),
  );
}
