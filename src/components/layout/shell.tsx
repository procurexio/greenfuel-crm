import Link from "next/link";
import type { Identity } from "@/features/auth/identity";
import { signOut } from "@/app/login/actions";
import { Navigation } from "./navigation";
import { pageName } from "./names";
import { Card } from "@/components/ui/card";
export type Page =
  | "My Complaints"
  | "Plant Operations"
  | "BRC Incoming"
  | "Complaints"
  | "Pending Complaints"
  | "RTP Approvals"
  | "Reports"
  | "Email Notifications"
  | "Home"
  | "Account"
  | "Product Units"
  | "Product Models"
  | "Plants"
  | "Employees"
  | "Zones"
  | "States"
  | "Customers"
  | "Dealers";
export function Shell({
  page,
  user,
  items,
  roles,
  retry,
  children,
}: {
  page: Page;
  user: Identity;
  items: readonly { title: string; href: string }[];
  roles: Record<Identity["grants"][number]["role"], string>;
  retry?: boolean;
  children?: React.ReactNode;
}) {
  const oversight = user.grants.some((g) => g.role === "APPLICATION_ADMIN");
  return (
    <div className="min-h-dvh md:flex [overflow-wrap:anywhere]">
      <Navigation
        key={page}
        current={page}
        items={items}
        person={{
          name: user.displayName,
          access: user.grants.map(
            (g) => roles[g.role] + " · " + (g.plantName ?? "All plants"),
          ),
        }}
      />
      <div className="min-w-0 flex-1">
        <header className="flex h-16 items-center justify-between gap-3 border-b bg-white px-4 sm:px-8">
          <h1 className="min-w-0 truncate text-lg font-semibold">
            {pageName(page)}
          </h1>
          <div className="flex shrink-0 items-center gap-3">
            <Link
              aria-label="My account"
              className="grid size-10 place-items-center rounded-full bg-tint font-semibold text-primary hover:bg-leaf"
              href="/account"
            >
              {Array.from(user.displayName)[0]?.toUpperCase()}
            </Link>
            <form action={signOut}>
              <button className="min-h-11 cursor-pointer rounded-lg px-2 text-sm font-semibold hover:text-primary hover:underline">
                Sign out
              </button>
            </form>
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
                    : "Manage Field Engineer, Plant Team and BRC access for your plants."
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
          {page === "Account" && (
            <>
              {
                <Card className="gap-2 px-6">
                  <p className="text-sm font-medium text-muted-foreground">
                    Signed in as
                  </p>
                  <h2 className="text-2xl font-semibold">{user.displayName}</h2>
                </Card>
              }
              <Card className="gap-3 px-6">
                <h2 className="text-lg font-semibold">Your access</h2>
                <ul className="divide-y">
                  {user.grants.map((g) => (
                    <li
                      className="flex flex-wrap items-center gap-3 py-3"
                      key={g.role + g.plantId}
                    >
                      <span className="rounded-md bg-[#e5f2ea] px-3 py-1.5 text-sm font-semibold text-primary">
                        {roles[g.role]}
                      </span>
                      <span>{g.plantId ? g.plantName : "All plants"}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
