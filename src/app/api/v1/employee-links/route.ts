import { employeeLink } from "@/features/mobile/resolve";
import { write } from "@/lib/server/api";
export function POST(request: Request) {
  return write(request, ({ token }, body) => employeeLink(token, body));
}
