import { maxPhoto } from "@/features/cases/schemas";
import { addPhoto } from "@/features/cases/service";
import { fail, writeBytes } from "@/lib/server/api";
import { limit } from "@/lib/server/limit";
export function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (request.headers.get("content-type") !== "image/jpeg")
    return fail("VALIDATION", "Only JPEG photos can be added.");
  return writeBytes(request, maxPhoto, async ({ token, query }, bytes) => {
    await limit("photo", token, 40);
    return addPhoto(
      token,
      { complaint: (await params).id, kind: query.kind },
      bytes,
    );
  });
}
