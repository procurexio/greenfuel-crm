import type { ReactNode } from "react";
import { ownerName, type Phase, type Step } from "./steps";
export function Progress({ phases }: { phases: Phase[] }) {
  const at = phases.findIndex((p) => p.state === "current");
  const current = phases[at];
  return (
    <div>
      {current && (
        <p className="mb-2 text-sm sm:hidden">
          <strong>{current.title}</strong>{" "}
          <span className="text-muted-foreground">
            · stage {at + 1} of {phases.length}
          </span>
        </p>
      )}
      <ol className="flex gap-1.5" aria-label="Progress">
        {phases.map((p) => (
          <li
            key={p.title}
            aria-current={p.state === "current" ? "step" : undefined}
            className="grid min-w-0 flex-1 content-start gap-2"
          >
            <span
              className={
                "h-1.5 rounded-full " +
                {
                  done: "bg-primary",
                  current: "bg-leaf ring-1 ring-primary",
                  next: "bg-border",
                  stopped: "bg-red-700",
                }[p.state]
              }
            />
            <span
              className={
                "hidden text-xs sm:block " +
                (p.state === "current"
                  ? "font-semibold text-foreground"
                  : p.state === "next"
                    ? "text-muted-foreground"
                    : "text-foreground")
              }
            >
              {p.title}
              <span className="sr-only">
                {p.state === "done"
                  ? " (done)"
                  : p.state === "current"
                    ? " (now)"
                    : ""}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
// The one place on a case page that asks for something.
export function NextPanel({
  step,
  mine,
  note,
  children,
}: {
  step: Step | null;
  mine: boolean;
  note?: ReactNode;
  children?: ReactNode;
}) {
  if (!step) return null;
  if (!mine)
    return (
      <section className="flex min-w-0 items-start gap-4 rounded-2xl border bg-card p-4 sm:p-6">
        <span
          aria-hidden
          className="mt-1.5 size-3 shrink-0 rounded-full bg-amber-500 ring-4 ring-amber-100"
        />
        <div className="grid gap-1">
          <h3 className="font-semibold">{step.waiting}</h3>
          <p className="hint">
            Nothing for you to do now. Next is {ownerName[step.owner]}.
          </p>
          {note}
        </div>
      </section>
    );
  return (
    <section
      aria-labelledby="next-step"
      className="min-w-0 overflow-hidden rounded-2xl border border-brand bg-card"
    >
      <div className="grid gap-1 bg-brand p-4 text-white sm:px-6 sm:py-5">
        <p className="text-sm font-semibold text-leaf">Your next step</p>
        <h3 id="next-step" className="text-xl font-semibold sm:text-2xl">
          {step.title}
        </h3>
        <p className="text-sm text-white/85">{step.help}</p>
      </div>
      <div className="grid min-w-0 gap-5 p-4 sm:p-6">
        {note}
        {children}
      </div>
    </section>
  );
}
