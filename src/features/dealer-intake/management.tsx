import { Card } from "@/components/ui/card";
import { AdminForm } from "../admin/components/form";
import { updatePortal } from "@/app/administration/portal-actions";
import { Preview } from "./preview";
import { registrationUrl } from "./credential";
import { stamp } from "@/lib/time";
type Dealer = {
  id: string;
  code: string;
  active: boolean;
  plantId: string;
  plant: { name: string };
  publicEnabled: boolean;
  tokens: { id: string; issuedAt: Date; revokedAt: Date | null }[];
  _count: { complaints: number };
};
export function DealerPortal({ dealer: d }: { dealer: Dealer }) {
  const last = d.tokens[0],
    current = last && !last.revokedAt ? last.id : "";
  let url: string;
  try {
    url = registrationUrl();
  } catch {
    url = "Configure APP_URL to use the portal.";
  }
  return (
    <Card className="min-w-0 px-5 wrap-anywhere">
      <h2 className="font-semibold">Dealer complaint registration</h2>
      <p>
        {d.code} · {d.plant.name} · {d.active ? "Active" : "Inactive"} ·{" "}
        {d._count.complaints} complaints
      </p>
      <p>{url}</p>
      <p>
        Public intake {d.publicEnabled ? "enabled" : "disabled"} · QR{" "}
        {current ? "issued" : last ? "revoked" : "not issued"}
      </p>
      {last && (
        <p>
          Generated {stamp(last.issuedAt)}{" "}
          {last.revokedAt && " · Revoked " + stamp(last.revokedAt)}
        </p>
      )}
      {current && d.publicEnabled && d.active && (
        <Preview
          key={current}
          id={d.id}
          plantId={d.plantId}
          current={current}
        />
      )}
      <div className="flex flex-wrap gap-3">
        {Object.entries({
          enable: "Enable public intake",
          disable: "Disable intake and revoke QR",
          generate: "Generate QR",
          rotate: "Regenerate QR",
          revoke: "Revoke QR",
        })
          .filter(([k]) =>
            k === "enable"
              ? !d.publicEnabled && d.active
              : k === "disable"
                ? d.publicEnabled
                : k === "revoke"
                  ? !!current
                  : d.publicEnabled &&
                    d.active &&
                    (k === "generate" ? !current : !!current),
          )
          .map(([action, label]) => (
            <AdminForm
              key={action}
              label={label}
              action={updatePortal}
              confirm={label + " for " + d.code + "?"}
            >
              {Object.entries({
                id: d.id,
                plantId: d.plantId,
                current,
                action,
              }).map(([k, v]) => (
                <input key={k} type="hidden" name={k} value={v} />
              ))}
            </AdminForm>
          ))}
      </div>
    </Card>
  );
}
