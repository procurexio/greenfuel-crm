import { endOtherSessions } from "@/features/account/service";
import { write } from "@/lib/server/api";
export function POST(request: Request) {
  return write(request, ({ token }, body) => endOtherSessions(token, body));
}
