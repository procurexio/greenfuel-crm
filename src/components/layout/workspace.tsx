import Link from "next/link";
import { redirect } from "next/navigation";
import { viewer } from "@/features/auth/server/viewer";
import { navigation, roles } from "@/config/navigation";
import { signOut } from "@/app/login/actions";
import { Navigation } from "./navigation";
import { Card } from "@/components/ui/card";
import { Landscape } from "@/features/auth/components/brand-panel";
export async function Workspace({
  page,
  retry,
  children,
}: {
  page:
    | "My Complaints"
    | "Plant Operations"
    | "BRC Incoming"
    | "Complaints"
    | "Pending Complaints"
    | "RTP Approvals"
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
  children?: React.ReactNode;
  retry?: boolean;
}) {
  const user = await viewer();
  const items = navigation(user ?? null);
  if (!user || !items.some((i) => i.title === page)) redirect("/login");
  const oversight = user.grants.some((g) => g.role === "APPLICATION_ADMIN");
  const plantAdmin = user.grants.some((g) => g.role === "PLANT_ADMIN");
  return (
    <div className="min-h-dvh md:flex [overflow-wrap:anywhere]">
      <Navigation key={page} current={page} items={items} />
      <div className="min-w-0 flex-1">
        <header className="flex h-18 items-center justify-between gap-3 border-b bg-white px-4 sm:px-8">
          <h1 className="text-xl font-semibold">{page}</h1>
          <div className="flex min-w-0 items-center gap-3">
            <Link
              aria-label="My account"
              className="grid size-11 place-items-center rounded-full bg-[#e5f2ea] font-semibold text-primary"
              href="/account"
            >
              {Array.from(user.displayName)[0]?.toUpperCase()}
            </Link>
            <form action={signOut}>
              <button className="min-h-11 cursor-pointer rounded-lg border px-3 text-sm font-semibold hover:bg-muted">
                Sign out
              </button>
            </form>
          </div>
        </header>
        <main className="admin mx-auto grid max-w-5xl gap-6 p-4 sm:p-8 lg:p-12">
          {["Employees", "Customers", "Dealers"].includes(page) && (
            <div className="border-l-4 border-primary pl-4">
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
          {children ?? (
            <>
              {page === "Home" ? (
                <section className="relative overflow-hidden rounded-2xl bg-brand px-6 py-10 text-white sm:p-10">
                  <div className="relative z-10 sm:w-3/5">
                    <p className="text-sm font-semibold text-[#bef08d]">
                      {oversight
                        ? "Global overview"
                        : plantAdmin
                          ? "Plant overview"
                          : "Customer Service Management"}
                    </p>
                    <h2 className="mt-3 text-3xl font-semibold tracking-tight lg:text-4xl">
                      Welcome, {user.displayName}
                    </h2>
                    <Link
                      href="/account"
                      className="mt-7 inline-flex min-h-11 items-center gap-3 rounded-lg bg-white px-4 font-semibold text-brand hover:bg-muted"
                    >
                      View account <span aria-hidden>→</span>
                    </Link>
                  </div>
                  <div className="absolute right-0 bottom-0 hidden w-2/5 sm:block">
                    <Landscape />
                  </div>
                </section>
              ) : (
                <Card className="gap-2 px-6">
                  <p className="text-sm font-medium text-muted-foreground">
                    Signed in as
                  </p>
                  <h2 className="text-2xl font-semibold">{user.displayName}</h2>
                </Card>
              )}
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
                      <span>{g.plantId ? g.plantName : "Global"}</span>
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
