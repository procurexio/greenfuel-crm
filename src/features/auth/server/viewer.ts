import "server-only";
import { cookies } from "next/headers";
import { runtimeDatabase } from "@/config/environment";
import { currentEmployee } from "./service";
import { cookieName } from "./config";
export async function viewer() {
  // First and outside the try: it marks the page as personal. Otherwise a build without a database
  // address stores "go to login" as the page for everyone.
  const token = (await cookies()).get(cookieName)?.value;
  try {
    if (!runtimeDatabase(process.env)) return undefined;
    return await currentEmployee(token);
  } catch {
    return undefined;
  }
}
