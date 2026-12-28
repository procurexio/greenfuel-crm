"use server";
import { after } from "next/server";
import { forgot } from "@/features/passwords/service";
// The answer is the same, and as fast, whether or not the account exists.
export async function requestLink(_: boolean, data: FormData) {
  const name = String(data.get("loginKey") ?? "");
  after(() =>
    forgot(name).catch(() => console.warn("Password request failed")),
  );
  return true;
}
