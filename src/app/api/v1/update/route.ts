import { updateCheck } from "@/features/releases/service";
import { read } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token, user, query }) =>
    updateCheck(token, user.id, query),
  );
}
