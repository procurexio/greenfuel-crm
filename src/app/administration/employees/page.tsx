import { Workspace } from "@/components/layout/workspace";
import { adminToken } from "@/features/admin/server";
import type { Params } from "@/features/admin/schemas";
import { employees } from "@/features/employees/service";
import { EmployeeView } from "@/features/employees/view";
export default async function Employees({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const token = await adminToken("staff.manage");
  const { invited, ...filters } = await searchParams;
  const data = await employees(token, filters);
  return (
    <Workspace page="Employees">
      <EmployeeView {...data} invited={String(invited ?? "")} />
    </Workspace>
  );
}
