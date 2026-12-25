import "server-only";
export const sessionSeconds = 8 * 60 * 60;
export const cookieName = "greenfuel_session";
export const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: sessionSeconds,
} as const;
