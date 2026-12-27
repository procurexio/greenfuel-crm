import { Workspace } from "@/components/layout/workspace";
import { adminToken } from "@/features/admin/server";
import type { Params } from "@/features/admin/schemas";
import { monitor } from "@/features/sla/repository";
import { Pending } from "@/features/sla/view";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const data = await monitor(
    await adminToken("complaints.read"),
    await searchParams,
  );
  return (
    <Workspace page="Pending Complaints">
      <Pending {...data} />
    </Workspace>
  );
}
