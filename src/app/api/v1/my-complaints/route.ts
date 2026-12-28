import { myComplaints } from "@/features/mobile/engineer";
import { read } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token, query }) => myComplaints(token, query));
}
