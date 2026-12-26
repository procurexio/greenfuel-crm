import { Workspace } from "@/components/layout/workspace";
import { adminToken } from "@/features/admin/server";
import type { Params } from "@/features/admin/schemas";
import { places } from "@/features/geography/service";
import { ReferenceView } from "@/features/admin/components/reference-view";
import { savePlace } from "../geography-actions";
export default async function States({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const data = await places(await adminToken(), "state", await searchParams);
  return (
    <Workspace page="States">
      <ReferenceView
        {...data}
        title="State"
        save={savePlace.bind(null, "state")}
      />
    </Workspace>
  );
}
