import type { Identity } from "@/features/auth/identity";
import type { TextSize } from "@/features/account/options";
import { AccountMenu } from "./account-menu";
import { AlertBell } from "./alert-bell";
import { CaseSearch } from "./case-search";
import { Fresh } from "./fresh";
import { Navigation } from "./navigation";
import { pageName } from "./names";
export type Page =
  | "My Complaints"
  | "Plant Operations"
  | "BRC Incoming"
  | "Complaints"
  | "Pending Complaints"
  | "RTP Approvals"
  | "Reports"
  | "Visit Calendar"
  | "Activity Log"
  | "Email Notifications"
  | "Home"
  | "System"
  | "Account"
  | "Product Units"
  | "Product Models"
  | "Plants"
  | "Employees"
  | "Zones"
  | "States"
  | "Customers"
  | "Dealers"
  | "Mobile App";
export function Shell({
  page,
  user,
  items,
  roles,
  retry,
  text = "standard",
  children,
}: {
  page: Page;
  user: Identity;
  items: readonly { title: string; href: string }[];
  roles: Record<Identity["grants"][number]["role"], string>;
  retry?: boolean;
  text?: TextSize;
  children?: React.ReactNode;
}) {
  const oversight = user.grants.some((g) => g.role === "APPLICATION_ADMIN");
  // Developers have no cases, so search and bell would always be empty.
  const developer = user.grants.every((g) => g.role === "DEVELOPER");
  const access = user.grants.map(
    (g) =>
      roles[g.role] +
      " · " +
      (g.plantName ?? (g.role === "DEVELOPER" ? "System" : "All plants")),
  );
  return (
    <div
      data-text={text}
      className="min-h-dvh md:flex [overflow-wrap:anywhere]"
    >
      <Fresh />
      <Navigation
        key={page}
        current={page}
        items={items}
        person={{
          name: user.displayName,
          access,
        }}
      />
      <div className="min-w-0 flex-1">
        <header className="relative flex h-16 items-center justify-between gap-3 border-b bg-white px-4 sm:px-8">
          <h1 className="min-w-0 truncate text-lg font-semibold">
            {pageName(page)}
          </h1>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            {!developer && (
              <>
                <CaseSearch />
                <AlertBell />
              </>
            )}
            <AccountMenu name={user.displayName} access={access} />
          </div>
        </header>
        <main className="admin mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-6 p-4 pb-16 sm:p-8 sm:pb-20">
          {["Employees", "Customers", "Dealers"].includes(page) && (
            <div className="rounded-xl bg-tint px-4 py-3">
              <p className="text-sm font-semibold text-primary">
                {oversight
                  ? "IT administration · Global oversight"
                  : "Plant administration · Operations"}
              </p>
              <p className="text-sm text-muted-foreground">
                {page === "Employees"
                  ? oversight
                    ? "Manage Plant Administrators and review employee access."
                    : "Manage Field Engineer, Plant Team and Repair Centre access for your plants."
                  : oversight
                    ? "Review records across plants and resolve shared data changes."
                    : "Only records associated with your authorized plants are shown."}
              </p>
            </div>
          )}
          {retry && (
            <p
              role="alert"
              className="rounded-lg border bg-white p-4 text-red-800"
            >
              Sign-out failed. Please try again.
            </p>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
