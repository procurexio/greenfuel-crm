import { searchCases } from "@/features/cases/service";
import { limit } from "@/lib/server/limit";
import { respond } from "@/lib/server/respond";
export function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q");
  return respond(async (token) => {
    await limit("search", token, 120);
    return searchCases(token, q);
  });
}
