import { Workspace } from "@/components/layout/workspace";
import { adminToken } from "@/features/admin/server";
import type { Params } from "@/features/admin/schemas";
import { plants } from "@/features/plants/service";
import { PlantView } from "@/features/plants/view";
export default async function Plants({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const token = await adminToken();
  const data = await plants(token, await searchParams);
  return (
    <Workspace page="Plants">
      <PlantView {...data} />
    </Workspace>
  );
}
