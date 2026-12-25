import { Workspace } from "@/components/layout/workspace";
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ retry?: string }>;
}) {
  return (
    <Workspace page="Account" retry={(await searchParams).retry === "1"} />
  );
}
