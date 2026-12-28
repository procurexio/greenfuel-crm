import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Workspace } from "@/components/layout/workspace";
import { cookieName } from "@/features/auth/server/config";
import { directoryScope } from "@/features/auth/server/policy";
import { viewer } from "@/features/auth/server/viewer";
import type { Params } from "@/features/admin/schemas";
import { dashboard } from "@/features/dashboards/service";
import { Dashboard } from "@/features/dashboards/view";
import { work } from "@/features/journey/repository";
import { Board } from "@/features/journey/board";
function Tab({
  href,
  current,
  children,
}: {
  href: string;
  current: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="flex min-h-11 items-center border-b-2 border-transparent px-1 font-semibold text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-foreground"
    >
      {children}
    </Link>
  );
}
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const token = (await cookies()).get(cookieName)?.value;
  const user = await viewer();
  if (!token || !user) redirect("/login");
  const { view, ...filters } = await searchParams;
  // Numbers and charts are for people who oversee a plant. Everyone else sees only their work.
  const oversees = !!directoryScope(user, "complaints.read");
  const overview =
    oversees && (view === "overview" || Object.keys(filters).length > 0);
  const [data, tasks] = await Promise.all([
    overview ? dashboard(token, filters).catch(() => null) : null,
    overview ? null : work(token).catch(() => null),
  ]);
  return (
    <Workspace page="Home">
      {oversees && (
        <nav aria-label="Home" className="flex gap-6 border-b">
          <Tab href="/" current={!overview}>
            To do
          </Tab>
          <Tab href="/?view=overview" current={overview}>
            Overview
          </Tab>
        </nav>
      )}
      {tasks ? (
        <Board data={tasks} />
      ) : data ? (
        <Dashboard {...data} panels={[]} />
      ) : (
        <p role="alert">
          This page could not load.{" "}
          <Link
            className="font-semibold text-primary underline"
            href={overview ? "/?view=overview" : "/"}
          >
            Try again
          </Link>
        </p>
      )}
    </Workspace>
  );
}
