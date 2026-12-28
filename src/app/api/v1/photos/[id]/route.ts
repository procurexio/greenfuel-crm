import { photo } from "@/features/cases/service";
import { read } from "@/lib/server/api";
export function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return read(
    request,
    async ({ token }) =>
      new Response(await photo(token, (await params).id), {
        headers: {
          "Content-Type": "image/jpeg",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, max-age=300",
        },
      }),
  );
}
