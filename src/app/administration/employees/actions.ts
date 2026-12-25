"use server";
import { submit } from "@/features/admin/server";
import { changeEmployee } from "@/features/employees/service";
export async function saveEmployee(data: FormData) {
  return submit("/administration/employees", (token) =>
    changeEmployee(token, Object.fromEntries(data)),
  );
}
