import { intakeOptions } from "@/features/mobile/admin";
import { read } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token }) => intakeOptions(token));
}
