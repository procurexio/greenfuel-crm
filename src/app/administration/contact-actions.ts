"use server";
import { submit } from "@/features/admin/server";
import { changeCustomer } from "@/features/customers/service";
import { changeDealer } from "@/features/dealers/service";
export async function saveCustomer(data: FormData) {
  return submit("/administration/customers", (token) =>
    changeCustomer(token, {
      ...Object.fromEntries(data),
      plants: data.getAll("plants"),
    }),
  );
}
export async function saveDealer(data: FormData) {
  return submit("/administration/dealers", (token) =>
    changeDealer(token, Object.fromEntries(data)),
  );
}
