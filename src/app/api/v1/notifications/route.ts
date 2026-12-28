import { markRead } from "@/features/alerts/service";
import { bell } from "@/features/mobile/overview";
import { drainLater } from "@/features/tracking/service";
import { read, write } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, async ({ token, query }) => {
    const result = await bell(token, query.page);
    // As on the web: someone is signed in, so waiting messages to customers can go out now.
    drainLater();
    return result;
  });
}
// One (id) or all as read.
export function POST(request: Request) {
  return write(request, ({ token }, body) => markRead(token, body));
}
