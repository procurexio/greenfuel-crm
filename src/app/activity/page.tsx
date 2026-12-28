import { cookies } from "next/headers";
import { cookieName } from "@/features/auth/server/config";
import { permits } from "@/features/auth/server/policy";
import { viewer } from "@/features/auth/server/viewer";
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
    permits((await viewer()) ?? null, "system.read")
      ? ((await cookies()).get(cookieName)?.value ?? "")
      : await adminToken("complaints.read"),
    await searchParams,
  );
  return (
    <Workspace page="Activity Log">
      <ActivityView data={data} />
    </Workspace>
  );
}
