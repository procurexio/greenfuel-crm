import { releaseList } from "@/features/mobile/manage";
import { changeRelease } from "@/features/releases/service";
import { read, write } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token }) => releaseList(token));
}
export function POST(request: Request) {
  return write(request, ({ token }, body) => changeRelease(token, body));
}
