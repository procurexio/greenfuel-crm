import { report as recordError } from "@/lib/server/errors";
import { cookies } from "next/headers";
import { cookieName } from "@/features/auth/server/config";
import { report, ExportLimit } from "@/features/reports/service";
import { workbook } from "@/features/reports/workbook";
import { ZodError } from "zod";
import { RuleError } from "@/features/admin/schemas";
import { limit } from "@/lib/server/limit";
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const token = (await cookies()).get(cookieName)?.value;
    if (!token) return new Response("Sign in first.", { status: 401, headers });
    await limit("export", token, 10);
    const result = await report(
      token,
      Object.fromEntries(new URL(request.url).searchParams),
      true,
    );
    const bytes = await workbook(result);
    return new Response(bytes, {
      headers: {
        ...headers,
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="GreenFuel-' + result.f.report + '.xlsx"',
      },
    });
  } catch (e) {
    if (e instanceof ExportLimit)
      return new Response("Too many rows. Narrow the report filters.", {
        status: 413,
        headers,
      });
    if (e instanceof RuleError)
      return new Response(e.message, { status: 429, headers });
    if (e instanceof ZodError)
      return new Response("Check report filters.", { status: 400, headers });
    if (e instanceof Error && e.message === "Access denied")
      return new Response("Access denied.", { status: 403, headers });
    recordError(e, "Report download");
    return new Response("Export unavailable. Check access or try again.", {
      status: 500,
      headers,
    });
  }
}
