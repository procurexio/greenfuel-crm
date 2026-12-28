import { managePortal } from "@/features/dealer-intake/manage";
import { write } from "@/lib/server/api";
// "view" answers with the registration address behind the QR code.
export function POST(request: Request) {
  return write(request, async ({ token }, body) => {
    const result = await managePortal(token, body);
    return body.action === "view"
      ? { id: String(body.id), link: result }
      : result;
  });
}
