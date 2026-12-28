import { noticeTarget } from "@/features/mobile/resolve";
import { read } from "@/lib/server/api";
// Where a tapped notification opens, for this person and with their access of this moment.
export function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return read(request, async ({ token }) =>
    noticeTarget(token, (await params).id),
  );
}
