import type { history } from "./repository";
import type { Timeline } from "../field-visits/repository";
import { names } from "./schemas";
import { AdminForm } from "../admin/components/form";
import { Badge as Mark } from "@/components/ui/badge";
import { saveRtp } from "@/app/complaints/rtp/actions";
type Requests = Awaited<ReturnType<typeof history>>;
export type { Requests };
export function Badge({ status }: { status: string }) {
  return (
    <Mark
      tone={
        status === "PENDING" ? "warn" : status === "APPROVED" ? "good" : "bad"
      }
    >
      {names[status]}
    </Mark>
  );
}
// Used only when sending the request together with the visit did not go through.
export function EngineerRtp({
  context,
  visit,
}: {
  context: { id: string; version: number; assignmentId: string };
  visit?: Timeline[number];
}) {
  if (visit?.outcome !== "RTP_RECOMMENDED") return null;
  return (
    <AdminForm action={saveRtp} label="Send request">
      {Object.entries({
        ...context,
        action: "submit",
        visitId: visit.id,
      }).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <label>
        Why it must be repaired at the plant
        <textarea
          name="reason"
          required
          defaultValue={visit.reason ?? ""}
          maxLength={2000}
        />
      </label>
      <label>
        Anything else to add?
        <textarea name="remarks" maxLength={2000} />
      </label>
    </AdminForm>
  );
}
