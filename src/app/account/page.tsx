import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Workspace } from "@/components/layout/workspace";
import { accountTabs, type AccountTab } from "@/features/account/options";
import { preferences, startPages } from "@/features/account/preferences";
import { account } from "@/features/account/service";
import { AccountView } from "@/features/account/view";
import type { Params } from "@/features/admin/schemas";
import { cookieName } from "@/features/auth/server/config";
import { viewer } from "@/features/auth/server/viewer";
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const token = (await cookies()).get(cookieName)?.value;
  const user = await viewer();
  if (!token || !user) redirect("/login");
  const { tab, done, retry } = await searchParams;
  return (
    <Workspace page="Account" retry={retry === "1"}>
      <AccountView
        {...await account(token)}
        tab={
          Object.hasOwn(accountTabs, String(tab))
            ? (tab as AccountTab)
            : "profile"
        }
        done={String(done ?? "")}
        settings={await preferences(user)}
        pages={startPages(user)}
      />
    </Workspace>
  );
}
