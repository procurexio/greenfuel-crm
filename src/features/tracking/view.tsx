import type { ReactNode } from "react";
import { Logo } from "@/components/layout/logo";
import { Facts, Panel } from "@/components/ui/panel";
import { dateLabel, stamp } from "@/lib/time";
import { Progress } from "../journey/progress";
import type { track } from "./service";
type Data = NonNullable<Awaited<ReturnType<typeof track>>>;
export function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="bg-brand px-5 py-4 text-white sm:px-8">
        <div className="mx-auto max-w-3xl sm:px-8">
          <Logo name="GreenFuel service" onDark />
        </div>
      </header>
      <main className="mx-auto grid max-w-3xl gap-5 p-4 sm:p-8">
        {children}
      </main>
    </div>
  );
}
export function DeadLink({ busy }: { busy: boolean }) {
  return (
    <PublicFrame>
      <Panel title={busy ? "Please wait a minute" : "This link does not work"}>
        <p>
          {busy
            ? "The page was opened too often. Try again in a minute."
            : "Check that you copied the whole link. Links stop working some weeks after a complaint is finished. Call GreenFuel if you need help."}
        </p>
      </Panel>
    </PublicFrame>
  );
}
export function TrackView({ data: d }: { data: Data }) {
  return (
    <PublicFrame>
      <section className="grid gap-5 rounded-2xl border bg-card p-5 sm:p-8">
        <div className="grid gap-1">
          <p className="hint">Your complaint is now</p>
          <h1 className="text-3xl font-semibold tracking-tight">{d.title}</h1>
          <p className="text-muted-foreground">{d.text}</p>
        </div>
        <Progress phases={d.phases} />
        {d.visit && (
          <p className="rounded-xl bg-tint p-4">
            Visit on{" "}
            <strong>
              {dateLabel(d.visit.date)}
              {d.visit.time && ", " + d.visit.time}
            </strong>
          </p>
        )}
        {d.courier && (
          <div className="grid justify-items-start gap-3 rounded-xl bg-tint p-4">
            <p>
              {d.courier.name}, tracking number{" "}
              <strong className="break-all">{d.courier.tracking}</strong>
              {d.courier.expected && (
                <span className="block">
                  Expected on {dateLabel(d.courier.expected)}
                </span>
              )}
            </p>
            {d.courier.url && (
              <a
                className="secondary"
                href={d.courier.url}
                target="_blank"
                rel="noreferrer noopener"
              >
                Open the courier&apos;s page
              </a>
            )}
          </div>
        )}
      </section>
      <Panel>
        <Facts
          data={{
            "Complaint number": d.reference,
            Product: d.product,
            Registered: stamp(d.registeredAt),
          }}
        />
      </Panel>
    </PublicFrame>
  );
}
