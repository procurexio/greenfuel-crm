import { lookupMatches } from "@/features/mobile/resolve";
import { read } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token, query }) => lookupMatches(token, query));
}
