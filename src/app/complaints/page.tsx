import { Workspace } from "@/components/layout/workspace";
import { adminToken } from "@/features/admin/server";
import type { Params } from "@/features/admin/schemas";
import { complaints } from "@/features/complaints/repository";
import { ComplaintView } from "@/features/complaints/view";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const data = await complaints(
    await adminToken("complaints.read"),
    await searchParams,
  );
  return (
    <Workspace page="Complaints">
      <ComplaintView {...data} />
    </Workspace>
  );
}
