import { logout } from "@/features/auth/server/service";
import { describeSession } from "@/features/mobile/session";
import { removeDevice } from "@/features/push/devices";
import { bearer, fail, read } from "@/lib/server/api";
import { report } from "@/lib/server/errors";
export function GET(request: Request) {
  return read(request, ({ token, user }) => describeSession(token, user));
}
// Signing out also ends the push messages of this phone.
export async function DELETE(request: Request) {
  const token = bearer(request);
  if (!token) return new Response(null, { status: 204 });
  await removeDevice(token, {}, "logout").catch(() => undefined);
  try {
    await logout(token);
  } catch (error) {
    report(error, "API sign out");
    return fail("INTERNAL", "You are not signed out on the server yet.");
  }
  return new Response(null, { status: 204 });
}
