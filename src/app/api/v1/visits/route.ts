import { recordVisit } from "@/features/field-visits/submit";
import { write } from "@/lib/server/api";
export function POST(request: Request) {
  return write(request, ({ token }, body) => recordVisit(token, body));
}
