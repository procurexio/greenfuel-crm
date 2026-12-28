import { report } from "@/features/reports/service";
import { workbook } from "@/features/reports/workbook";
import { read } from "@/lib/server/api";
import { limit } from "@/lib/server/limit";
export function GET(request: Request) {
  return read(request, async ({ token, query }) => {
    await limit("export", token, 10);
    const result = await report(token, query, true);
    return new Response(await workbook(result), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="GreenFuel-' + result.f.report + '.xlsx"',
      },
    });
  });
}
