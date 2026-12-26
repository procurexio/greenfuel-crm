import { Workspace } from "@/components/layout/workspace";
import { adminToken } from "@/features/admin/server";
import type { Params } from "@/features/admin/schemas";
import { approvals } from "@/features/rtp/repository";
import { Approvals } from "@/features/rtp/view";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const data = await approvals(
    await adminToken("complaints.read"),
    await searchParams,
  );
  return (
    <Workspace page="RTP Approvals">
      <Approvals {...data} />
    </Workspace>
  );
}
