import { ageBand, thresholds, type Band } from "../sla/clock";
import { cache } from "react";
const requestTime = cache(() => Date.now());
export function Age({
  at,
  closed,
  now,
}: {
  at: Date;
  closed?: { days: number | null; band: string | null };
  now?: number;
}) {
  const { days, band } = closed?.band
    ? closed
    : ageBand(at, now ?? requestTime());
  const info = thresholds[band as Band];
  return (
    <span
      className={
        "inline-block rounded-md px-2 py-1 text-xs font-semibold " + info.style
      }
    >
      {days === 1 ? "1 day" : days + " days"} · {info.label}
    </span>
  );
}
