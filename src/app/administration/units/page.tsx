import { Workspace } from "@/components/layout/workspace";
import { adminToken } from "@/features/admin/server";
import { redirect } from "next/navigation";
import type { Params } from "@/features/admin/schemas";
import { units } from "@/features/product-units/service";
import { Registry } from "@/features/product-units/view";
import { viewer } from "@/features/auth/server/viewer";
import { permits } from "@/features/auth/server/policy";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const token = await adminToken("units.read");
  if (params.new && permits((await viewer()) ?? null, "access.manage"))
    redirect("/administration/units");
  return (
    <Workspace page="Product Units">
      <Registry {...await units(token, params)} />
    </Workspace>
  );
}
