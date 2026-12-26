import { Operations } from "@/features/plant-receipts/view";
import type { Params } from "@/features/admin/schemas";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  return <Operations input={await searchParams} incoming={false} />;
}
