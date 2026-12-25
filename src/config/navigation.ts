import "server-only";
import type { Identity, Grant } from "@/features/auth/identity";
import { hasAccountAccess } from "@/features/auth/server/policy";
export const roles: Record<Grant["role"], string> = {
  APPLICATION_ADMIN: "Application Administrator",
  PLANT_ADMIN: "Plant Admin",
  FIELD_ENGINEER: "Field Engineer",
  PLANT_TEAM: "Plant Team",
  BRC: "BRC",
};
const pages = [
  { title: "Home", href: "/" },
  { title: "Account", href: "/account" },
] as const;
export function navigation(user: Identity | null) {
  return hasAccountAccess(user) ? pages : [];
}
