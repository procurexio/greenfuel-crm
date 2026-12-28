import { searchCases } from "@/features/cases/service";
import { respond } from "@/lib/server/respond";
export function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q");
  return respond((token) => searchCases(token, q));
}
