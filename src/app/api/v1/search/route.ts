import { search } from "@/features/mobile/overview";
import { read } from "@/lib/server/api";
import { limit } from "@/lib/server/limit";
export function GET(request: Request) {
  return read(request, async ({ token, query }) => {
    await limit("search", token, 120);
    return search(token, query);
  });
}
