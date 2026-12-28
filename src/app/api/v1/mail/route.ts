import { mailStatus } from "@/features/mobile/manage";
import { changeMail } from "@/features/notifications/server/management";
import { read, write } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token, query }) => mailStatus(token, query));
}
export function POST(request: Request) {
  return write(request, ({ token }, body) => changeMail(token, body));
}
