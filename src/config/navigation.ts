import "server-only";
import type { Identity, Grant } from "@/features/auth/identity";
import {
  engineerPlants,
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
const basePages = [
  { title: "Home", href: "/" },
  { title: "Account", href: "/account" },
] as const;
export function navigation(user: Identity | null) {
  if (!hasAccountAccess(user)) return [];
  const personal = engineerPlants(user).length
    ? [...basePages, { title: "My Complaints", href: "/my-complaints" }]
    : basePages;
  const pages = [
    ...personal,
    ...(permits(user, "access.manage") ||
    user?.grants.some(
      (g) => g.plantId && permits(user, "returns.read", { plantId: g.plantId }),
    )
      ? [{ title: "Plant Operations", href: "/returns" }]
      : []),
    ...(user?.grants.some(
      (g) =>
        g.plantId && permits(user, "incoming.read", { plantId: g.plantId }),
    )
      ? [{ title: "BRC Incoming", href: "/incoming" }]
      : []),
  ];
  const catalog = directoryScope(user, "models.read")
    ? [{ title: "Product Models", href: "/administration/models" }]
    : [];
  const visible = directoryScope(user, "customers.manage")
    ? [
        ...pages,
        ...(directoryScope(user, "complaints.read")
          ? [
              { title: "Complaints", href: "/complaints" },
              { title: "Pending Complaints", href: "/complaints/pending" },
              { title: "RTP Approvals", href: "/complaints/rtp" },
              { title: "Reports", href: "/reports" },
              { title: "Email Notifications", href: "/notifications" },
            ]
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
