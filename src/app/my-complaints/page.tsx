import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Workspace } from "@/components/layout/workspace";
import { cookieName } from "@/features/auth/server/config";
import type { Params } from "@/features/admin/schemas";
import { queue } from "@/features/assignments/queue";
import { QueueView } from "@/features/assignments/queue-view";
import { viewer } from "@/features/auth/server/viewer";
import { engineerPlants } from "@/features/auth/server/policy";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const actor = await viewer();
  if (!actor) redirect("/login");
  if (!engineerPlants(actor).length) redirect("/");
  const token = (await cookies()).get(cookieName)!.value;
  return (
    <Workspace page="My Complaints">
      <QueueView {...await queue(token, await searchParams)} />
    </Workspace>
  );
}
