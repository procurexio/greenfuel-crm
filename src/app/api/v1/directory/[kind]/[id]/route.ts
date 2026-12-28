import { directoryKind, directoryRecord } from "@/features/mobile/directory";
import { read } from "@/lib/server/api";
export function GET(
  request: Request,
  { params }: { params: Promise<{ kind: string; id: string }> },
) {
  return read(request, async ({ token }) => {
    const { kind, id } = await params;
    return directoryRecord(token, directoryKind.parse(kind), id);
  });
}
