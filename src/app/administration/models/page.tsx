import { Workspace } from "@/components/layout/workspace";
import { adminToken } from "@/features/admin/server";
import type { Params } from "@/features/admin/schemas";
import { productModels } from "@/features/products/service";
import { Catalog } from "@/features/products/view";
export default async function Models({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const params = await searchParams;
  const token = await adminToken(params.new ? undefined : "models.read");
  return (
    <Workspace page="Product Models">
      <Catalog {...await productModels(token, params)} />
    </Workspace>
  );
}
