import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Workspace } from "@/components/layout/workspace";
import { Tabs } from "@/components/ui/tabs";
import { cookieName } from "@/features/auth/server/config";
import { directoryScope, permits } from "@/features/auth/server/policy";
import { viewer } from "@/features/auth/server/viewer";
import type { Params } from "@/features/admin/schemas";
import { dashboard } from "@/features/dashboards/service";
import { Dashboard } from "@/features/dashboards/view";
import { work } from "@/features/journey/repository";
import { Board } from "@/features/journey/board";
import { Confirm } from "@/features/onboarding/confirm";
import { welcomeFor } from "@/features/onboarding/service";
import { Welcome } from "@/features/onboarding/view";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const token = (await cookies()).get(cookieName)?.value;
  const user = await viewer();
  if (!token || !user) redirect("/login");
  if (permits(user, "system.read")) redirect("/system");
  const { view, batch, ...filters } = await searchParams;
  // Numbers and charts are for people who oversee a plant. Everyone else sees only their work.
  const oversees = !!directoryScope(user, "complaints.read");
  const overview =
    oversees && (view === "overview" || Object.keys(filters).length > 0);
  const [data, tasks, welcome] = await Promise.all([
    overview ? dashboard(token, filters).catch(() => null) : null,
    overview ? null : work(token, batch).catch(() => null),
    welcomeFor(user).catch(() => null),
  ]);
  if (welcome)
    return (
      <Workspace page="Home">
        <Welcome data={welcome}>
          <Confirm />
        </Welcome>
      </Workspace>
    );
  return (
    <Workspace page="Home">
      {oversees && (
        <Tabs
          label="Home"
          items={[
            { title: "To do", href: "/", current: !overview },
            { title: "Overview", href: "/?view=overview", current: overview },
          ]}
        />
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
