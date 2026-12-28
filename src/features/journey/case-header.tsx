import type { ReactNode } from "react";
import Link from "next/link";
import { Age } from "../complaints/age";
import { Progress } from "./progress";
import { phases } from "./steps";
import type { Work } from "./repository";
export function CaseHeader({
  work,
  now,
  back,
  closed,
  approved,
  children,
}: {
  work: Work;
  now?: number;
  back: { href: string; title: string };
  closed?: { days: number | null; band: string | null; outcome?: string };
  approved?: boolean;
  children?: ReactNode;
}) {
  const done = work.status === "CLOSED";
  return (
    <header className="grid min-w-0 gap-5">
      <Link
        href={back.href}
        className="justify-self-start text-sm font-semibold text-primary hover:underline"
      >
        ← {back.title}
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4 wrap-anywhere">
        <div className="min-w-0">
          <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {work.customer}
          </h2>
          <p className="mt-1 text-muted-foreground">
            {work.product || "Product not known"} ·{" "}
            {work.serial || "serial not known"}
          </p>
          <p className="mt-1 text-sm">
            {work.reference} · {work.plant}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {children}
          <Age
            now={now}
            at={work.registeredAt}
            closed={done ? closed : undefined}
          />
        </div>
      </div>
      <Progress
        phases={phases(work.status, !!approved, done ? closed?.outcome : null)}
      />
    </header>
  );
}
