import "server-only";
import type { Identity, Grant } from "@/features/auth/identity";
import {
  hasAccountAccess,
  permits,
  directoryScope,
} from "@/features/auth/server/policy";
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
  if (!hasAccountAccess(user)) return [];
  const catalog = directoryScope(user, "models.read")
    ? [{ title: "Product Models", href: "/administration/models" }]
    : [];
  const visible = directoryScope(user, "customers.manage")
    ? [
        ...pages,
        ...(directoryScope(user, "complaints.read")
          ? [{ title: "Complaints", href: "/complaints" }]
          : []),
        ...catalog,
        ...(directoryScope(user, "units.read")
          ? [{ title: "Product Units", href: "/administration/units" }]
          : []),
        { title: "Customers", href: "/administration/customers" },
        { title: "Dealers", href: "/administration/dealers" },
      ]
    : pages;
  return permits(user, "access.manage")
    ? [
        ...visible,
        { title: "Zones", href: "/administration/zones" },
        { title: "States", href: "/administration/states" },
        { title: "Plants", href: "/administration/plants" },
        { title: "Employees", href: "/administration/employees" },
      ]
    : directoryScope(user, "staff.manage")
      ? [...visible, { title: "Employees", href: "/administration/employees" }]
      : visible;
}
