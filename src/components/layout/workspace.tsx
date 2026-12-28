import { redirect } from "next/navigation";
import { viewer } from "@/features/auth/server/viewer";
import { navigation } from "@/config/navigation";
import { roleNames } from "@/config/roles";
import { preferences } from "@/features/account/preferences";
import { Shell, type Page } from "./shell";
// Checks the session on every request, then hands presentation to the shell.
export async function Workspace({
  page,
  retry,
  children,
}: {
  page: Page;
  children?: React.ReactNode;
  retry?: boolean;
}) {
  const user = await viewer();
  const items = navigation(user ?? null);
  if (!user || !items.some((i) => i.title === page)) redirect("/login");
  return (
    <Shell
      page={page}
      user={user}
      items={items}
      roles={roleNames}
      retry={retry}
      text={(await preferences(user)).text}
    >
      {children}
    </Shell>
  );
}
