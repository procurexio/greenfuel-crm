import { complaintCommand } from "@/features/complaints/commands";
import { complaintList } from "@/features/mobile/admin";
import { sendTracking } from "@/features/tracking/service";
import { read, write } from "@/lib/server/api";
export function GET(request: Request) {
  return read(request, ({ token, query }) => complaintList(token, query));
}
export function POST(request: Request) {
  return write(request, async ({ token }, body) => {
    if (body.action !== "tracking")
      return complaintCommand(body.action)(token, body);
    await sendTracking(token, body.id);
    return { id: String(body.id), message: "The tracking link was sent." };
  });
}
