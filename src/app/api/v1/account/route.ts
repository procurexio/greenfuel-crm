import { myAccount } from "@/features/mobile/session";
import { read } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token }) => myAccount(token));
}
