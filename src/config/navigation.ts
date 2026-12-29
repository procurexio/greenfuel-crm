import "server-only";
import type { Identity } from "@/features/auth/identity";
import {
  engineerPlants,
  hasAccountAccess,
  permits,
  directoryScope,
} from "@/features/auth/server/policy";
const basePages = [
  { title: "Home", href: "/" },
  { title: "Account", href: "/account" },
] as const;
export function navigation(user: Identity | null) {
  if (!hasAccountAccess(user)) return [];
  if (permits(user, "system.read"))
    return [
      { title: "System", href: "/system" },
      { title: "Activity Log", href: "/activity" },
      basePages[1],
    ];
  const personal = engineerPlants(user).length
    ? [
        ...basePages,
        { title: "My Complaints", href: "/my-complaints" },
        { title: "Visit Calendar", href: "/calendar" },
      ]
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
              ...(engineerPlants(user).length
                ? []
                : [{ title: "Visit Calendar", href: "/calendar" }]),
              { title: "Reports", href: "/reports" },
              { title: "Email Notifications", href: "/notifications" },
              { title: "Activity Log", href: "/activity" },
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
        { title: "Mobile App", href: "/administration/app" },
      ]
    : directoryScope(user, "staff.manage")
      ? [...visible, { title: "Employees", href: "/administration/employees" }]
      : visible;
}
