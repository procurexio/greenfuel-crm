import "server-only";
import { cookies } from "next/headers";
import { runtimeDatabase } from "@/config/environment";
import { currentEmployee } from "./service";
import { cookieName } from "./config";
export async function viewer() {
  try {
    if (!runtimeDatabase(process.env)) return undefined;
    return await currentEmployee((await cookies()).get(cookieName)?.value);
  } catch {
    return undefined;
  }
}
