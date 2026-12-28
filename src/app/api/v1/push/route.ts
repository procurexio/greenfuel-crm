import { changePush } from "@/features/push/manage";
import { write } from "@/lib/server/api";
export function POST(request: Request) {
  return write(request, ({ token }, body) => changePush(token, body));
}
