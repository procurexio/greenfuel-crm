import { cookies } from "next/headers";
import { Workspace } from "@/components/layout/workspace";
import { cookieName } from "@/features/auth/server/config";
import type { Params } from "@/features/admin/schemas";
import { calendar } from "@/features/calendar/service";
import { CalendarView } from "@/features/calendar/view";
import { Notice } from "@/components/ui/panel";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const token = (await cookies()).get(cookieName)?.value ?? "";
  // Workspace sends anyone without this page back to sign in.
  const data = await calendar(token, await searchParams).catch(() => null);
  return (
    <Workspace page="Visit Calendar">
      {data ? (
        <CalendarView data={data} />
      ) : (
        <Notice>The calendar is not available for this plant.</Notice>
      )}
    </Workspace>
  );
}
