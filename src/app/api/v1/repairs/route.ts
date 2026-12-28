import { operationList } from "@/features/mobile/operations";
import { recordRepair } from "@/features/repairs/service";
import { read, write } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token, query }) => operationList(token, query, true));
}
export function POST(request: Request) {
  return write(request, ({ token }, body) => recordRepair(token, body));
}
