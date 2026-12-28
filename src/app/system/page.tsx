import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Workspace } from "@/components/layout/workspace";
import type { Params } from "@/features/admin/schemas";
import { cookieName } from "@/features/auth/server/config";
import { permits } from "@/features/auth/server/policy";
import { viewer } from "@/features/auth/server/viewer";
import { errors, health } from "@/features/system/service";
import { ErrorsView, HealthView, SystemTabs } from "@/features/system/view";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const user = await viewer();
  if (!user) redirect("/login");
  if (!permits(user, "system.read")) redirect("/");
  const token = (await cookies()).get(cookieName)?.value ?? "";
  const { tab, ...filters } = await searchParams;
  if (tab === "errors")
    return (
      <Workspace page="System">
        <SystemTabs tab="errors" />
        <ErrorsView data={await errors(token, filters)} />
      </Workspace>
    );
  const data = await health(token);
  return (
    <Workspace page="System">
      <SystemTabs tab="health" open={data.counts.errors} />
      <HealthView data={data} />
    </Workspace>
  );
}
