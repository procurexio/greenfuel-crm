import { approvalList } from "@/features/mobile/admin";
import { changeRtp } from "@/features/rtp/service";
import { read, write } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token, query }) => approvalList(token, query));
}
export function POST(request: Request) {
  return write(request, ({ token }, body) => changeRtp(token, body));
}
