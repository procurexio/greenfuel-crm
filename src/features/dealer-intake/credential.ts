import "server-only";
import { createHmac, createHash } from "node:crypto";
export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function credential(id: string) {
  const key = process.env.DEALER_QR_KEY;
  if (!key || !/^[a-f0-9]{64}$/i.test(key))
    throw Error("Dealer QR configuration unavailable");
  return createHmac("sha256", Buffer.from(key, "hex"))
    .update("dealer-qr-v1:" + id)
    .digest("base64url");
}
export function registrationUrl() {
  const url = new URL(process.env.APP_URL ?? "");
  if (
    url.username ||
    url.password ||
    !(
      url.protocol === "https:" ||
      (process.env.CRM_ENV !== "production" &&
        url.protocol === "http:" &&
        ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname))
    )
  )
    throw Error("Invalid portal origin");
  return new URL("/dealer/complaint", url.origin).href;
}
