import { Workspace } from "@/components/layout/workspace";
import { activity } from "@/features/activity/service";
import { ActivityView } from "@/features/activity/view";
import type { Params } from "@/features/admin/schemas";
import { adminToken } from "@/features/admin/server";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const data = await activity(
    await adminToken("complaints.read"),
    await searchParams,
  );
  return (
    <Workspace page="Activity Log">
      <ActivityView data={data} />
    </Workspace>
  );
}
