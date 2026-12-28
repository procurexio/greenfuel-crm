import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { navigation } from "@/config/navigation";
import type { Identity } from "../auth/identity";
import { cookieOptions } from "../auth/server/config";
import { directoryScope } from "../auth/server/policy";
import { pageName } from "@/components/layout/names";
import { textSizes } from "./options";
// Kept on the device, one record per person, so people sharing a plant computer keep their own.
const schema = z.object({
  text: z.enum(textSizes).catch("standard"),
  start: z.string().catch("/"),
});
export type Preferences = z.infer<typeof schema>;
const key = (user: Identity) => "greenfuel_prefs_" + user.id;
// Only pages this person can open today.
export function startPages(user: Identity) {
  const pages = navigation(user)
    .filter((i) => i.title !== "Account")
    .map((i) => ({ href: i.href, title: pageName(i.title) }));
  if (directoryScope(user, "complaints.read"))
    pages.splice(1, 0, { href: "/?view=overview", title: "Overview" });
  return pages;
}
function read(user: Identity, input: unknown): Preferences {
  const { text, start } = schema.parse(input);
  return {
    text,
    start: startPages(user).some((p) => p.href === start) ? start : "/",
  };
}
export async function preferences(user: Identity) {
  let saved: unknown;
  try {
    saved = JSON.parse((await cookies()).get(key(user))?.value ?? "{}");
  } catch {
    saved = {};
  }
  return read(user, saved ?? {});
}
export async function remember(user: Identity, input: unknown) {
  (await cookies()).set(key(user), JSON.stringify(read(user, input)), {
    ...cookieOptions,
    maxAge: 365 * 24 * 60 * 60,
  });
}
