import type { NextConfig } from "next";
import { environmentSchema } from "./src/config/environment";
environmentSchema.parse(process.env);
const live = process.env.NODE_ENV === "production";
// The browser may load and send only to this site. Development needs eval and a socket for reloading.
const policy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'" + (live ? "" : " 'unsafe-eval'"),
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self'" + (live ? "" : " ws:"),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");
const headers = [
  { key: "Content-Security-Policy", value: policy },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "no-referrer" },
  // The camera reads serial numbers. Nothing else is needed.
  {
    key: "Permissions-Policy",
    value: "camera=(self), microphone=(), geolocation=(), payment=()",
  },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(live
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]
    : []),
];
const config: NextConfig = {
  poweredByHeader: false,
  // Development only. Gives memory back after every save to disk, for PCs with little to spare.
  experimental: { turbopackMemoryEviction: "full" },
  headers: async () => [{ source: "/:path*", headers }],
};
export default config;
