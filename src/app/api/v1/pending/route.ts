import { pendingList } from "@/features/mobile/admin";
import { read } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token, query }) => pendingList(token, query));
}
