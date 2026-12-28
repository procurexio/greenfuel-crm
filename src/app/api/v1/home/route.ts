import { home } from "@/features/mobile/overview";
import { read } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token, user, query }) =>
    home(token, user, query.batch),
  );
}
