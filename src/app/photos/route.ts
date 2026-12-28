import { addPhoto } from "@/features/cases/service";
import { maxPhoto } from "@/features/cases/schemas";
import { readBody, sameOrigin } from "@/lib/server/body";
import { respond } from "@/lib/server/respond";
export function POST(request: Request) {
  if (
    !sameOrigin(request) ||
    request.headers.get("content-type") !== "image/jpeg"
  )
    return new Response(null, { status: 403 });
  const { searchParams: q } = new URL(request.url);
  return respond(async (token) =>
    addPhoto(
      token,
      { complaint: q.get("complaint"), kind: q.get("kind") },
      await readBody(request, maxPhoto),
    ),
  );
}
