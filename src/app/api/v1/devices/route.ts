import { registerDevice, removeDevice } from "@/features/push/devices";
import { write } from "@/lib/server/api";
export function POST(request: Request) {
  return write(request, ({ token }, body) =>
    body.action === "remove"
      ? removeDevice(token, { id: body.id })
      : registerDevice(token, body),
  );
}
