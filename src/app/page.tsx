import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Workspace } from "@/components/layout/workspace";
import { cookieName } from "@/features/auth/server/config";
import type { Params } from "@/features/admin/schemas";
import { dashboard } from "@/features/dashboards/service";
import { Dashboard } from "@/features/dashboards/view";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) redirect("/login");
  const data = await dashboard(token, await searchParams).catch(() => null);
  return (
    <Workspace page="Home">
      {data ? (
        <Dashboard {...data} />
      ) : (
        <p role="alert">
          Dashboard unavailable.{" "}
          <Link className="underline" href="/">
            Reset filters and retry
          </Link>
        </p>
      )}
    </Workspace>
  );
}
