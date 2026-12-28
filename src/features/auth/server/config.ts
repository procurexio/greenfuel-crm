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
// Holds the first step of signing in while the code is on its way. It opens nothing by itself.
export const stepCookie = "greenfuel_signin";
export const stepOptions = {
  ...cookieOptions,
  path: "/login",
  maxAge: 10 * 60,
} as const;
