import { report } from "@/lib/server/errors";
import "server-only";
import { cookies } from "next/headers";
import { ZodError } from "zod";
import { RuleError } from "@/features/admin/schemas";
import { cookieName } from "@/features/auth/server/config";
const headers = { "Cache-Control": "private, no-store" };
// Shared shape for the small endpoints that the top bar and photos use.
export async function respond(
  work: (token: string) => Promise<Response | object | void>,
) {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return new Response(null, { status: 401, headers });
  try {
    const result = await work(token);
    return result instanceof Response
      ? result
      : Response.json(result ?? {}, { headers });
  } catch (error) {
    if (error instanceof RuleError)
      return Response.json({ error: error.message }, { status: 409, headers });
    report(error, "Request");
    const denied = error instanceof Error && error.message === "Access denied";
    return new Response(null, {
      status: denied ? 403 : error instanceof ZodError ? 400 : 500,
      headers,
    });
  }
}
