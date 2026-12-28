import { activityLog } from "@/features/mobile/overview";
import { read } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token, query }) => activityLog(token, query));
}
