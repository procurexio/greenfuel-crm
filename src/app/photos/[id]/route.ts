import { photo } from "@/features/cases/service";
import { respond } from "@/lib/server/respond";
export function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return respond(
    async (token) =>
      new Response(await photo(token, (await params).id), {
        headers: {
          "Content-Type": "image/jpeg",
          "Content-Disposition": "inline",
          "Content-Security-Policy": "default-src 'none'; sandbox",
          "X-Content-Type-Options": "nosniff",
          // Photos never change, but access can. Reuse them within a visit only.
          "Cache-Control": "private, max-age=300",
        },
      }),
  );
}
