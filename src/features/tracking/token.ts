import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
// A link is the complaint number and a signature over it. Nothing is stored, a made-up link is
// refused before any query, and knowing a complaint number is not enough to open it. The tracking link only shows the status. Rating
// has a signature of its own, so passing on the tracking link never lets anyone change anything.
export type Use = "track" | "rate";
function sign(use: Use, reference: string) {
  const key = process.env.DEALER_QR_KEY;
  if (!key || !/^[a-f0-9]{64}$/i.test(key)) return null;
  return createHmac("sha256", Buffer.from(key, "hex"))
    .update(use + "-v1:" + reference)
    .digest("base64url");
}
export function publicPath(use: Use, c: { reference: string }) {
  const signature = sign(use, c.reference);
  return signature && "/" + use + "/" + c.reference + "." + signature;
}
// The complaint number of a genuine link.
export function verify(use: Use, token: string) {
  const match = /^(GF-[0-9A-F]{16})\.([A-Za-z0-9_-]{43})$/.exec(token);
  const expected = match && sign(use, match[1]);
  return expected &&
    timingSafeEqual(Buffer.from(expected), Buffer.from(match[2]))
    ? match[1]
    : null;
}
