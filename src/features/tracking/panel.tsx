import { Paged } from "@/components/ui/paged";
import { Badge } from "@/components/ui/badge";
import { Panel } from "@/components/ui/panel";
import { Stars } from "@/components/ui/stars";
import { stamp } from "@/lib/time";
import { TrackingButtons } from "./buttons";
import { messageNames, messageProblems, scores } from "./schemas";
import type { customerSide } from "./service";
type Data = Awaited<ReturnType<typeof customerSide>>;
export function CustomerPanel({
  id,
  data: d,
  canSend,
}: {
  id: string;
  data: Data;
  canSend: boolean;
}) {
  return (
    <Panel title="Customer updates">
      {d.rating && (
        <div className="rounded-xl bg-tint p-4">
          <p className="flex flex-wrap items-center gap-2">
            <Stars score={d.rating.score} />
            <strong>{scores[d.rating.score - 1]}</strong>
            <span className="hint">{stamp(d.rating.createdAt)}</span>
          </p>
          {d.rating.comment && (
            <p className="mt-1 whitespace-pre-wrap">{d.rating.comment}</p>
          )}
        </div>
      )}
      <p className="hint">
        {d.contacts.length
          ? "We email " +
            d.contacts
              .map((c) => c.address + " (" + c.audience + ")")
              .join(" and ") +
            " when the case is registered, a visit is booked, plant repair is approved, the product is sent and the case is closed."
          : "No email address is given for the customer or dealer. Share the tracking link yourself, for example on WhatsApp."}
      </p>
      {d.ratePath && !d.rating && (
        <p className="hint">
          Not rated yet. The rating has its own link, and it works once.
        </p>
      )}
      {d.path ? (
        <TrackingButtons
          id={id}
          path={d.path}
          ratePath={d.rating ? null : d.ratePath}
          canSend={canSend && d.contacts.length > 0}
        />
      ) : (
        <p className="hint">
          Tracking links are not set up. IT must set DEALER_QR_KEY.
        </p>
      )}
      {d.messages.length > 0 && (
        <Paged label="Emails" size={5} className="divide-y border-t text-sm">
          {d.messages.map((m) => (
            <li
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3"
            >
              <span className="min-w-0">
                <strong>{messageNames[m.kind]}</strong> to {m.address}
                <span className="hint block">
                  {stamp(m.sentAt ?? m.createdAt)}
                  {m.lastError &&
                    ". " + (messageProblems[m.lastError] ?? "Not sent.")}
                </span>
              </span>
              <Badge
                tone={
                  m.status === "SENT"
                    ? "good"
                    : m.status === "FAILED"
                      ? "bad"
                      : "neutral"
                }
              >
                {m.status === "SENT"
                  ? "Sent"
                  : m.status === "FAILED" || m.status === "SKIPPED"
                    ? "Not sent"
                    : "Waiting"}
              </Badge>
            </li>
          ))}
        </Paged>
      )}
    </Panel>
  );
}
