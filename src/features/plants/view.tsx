import { ReferenceView } from "@/features/admin/components/reference-view";
import { savePlant } from "@/app/administration/plants/actions";
import type { plants } from "./service";
export function PlantView({
  plant,
  ...data
}: Awaited<ReturnType<typeof plants>>) {
  return (
    <ReferenceView {...data} record={plant} title="Plant" save={savePlant} />
  );
}
