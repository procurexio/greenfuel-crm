import { openCase } from "@/features/mobile/resolve";
import { read } from "@/lib/server/api";
export function GET(
  request: Request,
  { params }: { params: Promise<{ desk: string; id: string }> },
) {
  return read(request, async ({ token }) => {
    const { desk, id } = await params;
    return openCase(token, desk, id);
  });
}
