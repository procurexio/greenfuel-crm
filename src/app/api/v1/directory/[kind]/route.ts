import {
  directoryKind,
  directoryList,
  directoryNew,
  directorySave,
} from "@/features/mobile/directory";
import { read, write } from "@/lib/server/api";
type Context = { params: Promise<{ kind: string }> };
export function GET(request: Request, { params }: Context) {
  return read(request, async ({ token, query }) => {
    const kind = directoryKind.parse((await params).kind);
    return query.new === "1"
      ? directoryNew(token, kind)
      : directoryList(token, kind, query);
  });
}
export function POST(request: Request, { params }: Context) {
  return write(request, async ({ token }, body) =>
    directorySave(token, directoryKind.parse((await params).kind), body),
  );
}
