import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Step, Welcome as Greeting } from "./service";
function Tick() {
  return (
    <svg
      aria-hidden
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
// Where a new employee is: password, app, sign-in.
export function Stepper({ steps, at }: { steps: string[]; at: number }) {
  return (
    <ol
      aria-label={"Step " + (at + 1) + " of " + steps.length}
      className="mb-7 flex items-center gap-2 text-sm"
    >
      {steps.map((title, i) => (
        <li
          key={title}
          aria-current={i === at ? "step" : undefined}
          className={cn(
            "flex min-w-0 items-center gap-2",
            i < steps.length - 1 && "flex-1",
          )}
        >
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold",
              i < at && "border-primary bg-primary text-white",
              i === at && "border-primary bg-tint text-primary",
              i > at && "text-muted-foreground",
            )}
          >
            {i < at ? <Tick /> : i + 1}
          </span>
          <span
            className={cn(
              "truncate font-medium",
              i !== at && "text-muted-foreground max-sm:sr-only",
            )}
          >
            {title}
          </span>
          {i < steps.length - 1 && (
            <span aria-hidden className="h-px min-w-3 flex-1 bg-border" />
          )}
        </li>
      ))}
    </ol>
  );
}
export function Welcome({
  data,
  children,
}: {
  data: Greeting;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby="welcome"
      className="overflow-hidden rounded-2xl border bg-card"
    >
      <div className="bg-brand px-5 py-6 text-white sm:px-7">
        <h2 id="welcome" className="text-2xl font-semibold tracking-tight">
          Welcome, {data.name}
        </h2>
        <p className="mt-1.5 text-white/85">{data.intro}</p>
      </div>
      <ol className="grid gap-6 px-5 py-6 sm:px-7 lg:grid-cols-3">
        {data.steps.map((s, i) => (
          <li key={s.title} className="flex gap-3.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-tint font-semibold text-primary">
              {i + 1}
            </span>
            <span className="grid content-start gap-0.5">
              <strong className="leading-8 font-semibold">{s.title}</strong>
              <span className="text-sm text-muted-foreground">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="border-t px-5 py-4 sm:px-7">{children}</div>
    </section>
  );
}
export function Progress({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {steps.map((s, i) => (
        <li key={s.title} className="flex min-w-0 gap-3">
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-full border text-xs font-semibold",
              s.state === "done" && "border-primary bg-primary text-white",
              s.state === "current" && "border-primary bg-tint text-primary",
              s.state === "problem" &&
                "border-amber-400 bg-amber-50 text-amber-950",
              s.state === "open" && "text-muted-foreground",
            )}
          >
            {s.state === "done" ? (
              <Tick />
            ) : s.state === "problem" ? (
              "!"
            ) : (
              i + 1
            )}
          </span>
          <span className="grid min-w-0 content-start">
            <strong className="leading-7 font-semibold">{s.title}</strong>
            <span
              className={cn(
                "text-sm",
                s.state === "problem"
                  ? "text-amber-950"
                  : "text-muted-foreground",
              )}
            >
              {s.text}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
