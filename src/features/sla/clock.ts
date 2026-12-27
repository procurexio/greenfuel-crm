export const day = 86_400_000;
export const bands = ["Green", "Yellow", "Red", "Critical Red"] as const;
export type Band = (typeof bands)[number];
export const thresholds = {
  Green: {
    start: 0,
    label: "Within SLA",
    style: "bg-green-100 text-green-950",
  },
  Yellow: {
    start: 3,
    label: "Approaching Overdue",
    style: "bg-yellow-100 text-yellow-950",
  },
  Red: { start: 6, label: "Overdue", style: "bg-red-100 text-red-900" },
  "Critical Red": {
    start: 8,
    label: "Critical Delay",
    style: "bg-red-900 text-white",
  },
};
export function elapsedDays(at: Date, now: number) {
  return Math.max(0, Math.floor((now - at.getTime()) / day));
}
export function ageBand(at: Date, now = Date.now()) {
  const days = elapsedDays(at, now);
  const band =
    bands.findLast((key) => days >= thresholds[key].start) ?? "Green";
  return { days, band };
}
export function range(band: Band, now: number) {
  const next = bands[bands.indexOf(band) + 1];
  return {
    ...(next && { gt: new Date(now - thresholds[next].start * day) }),
    ...(band !== "Green" && {
      lte: new Date(now - thresholds[band].start * day),
    }),
  };
}
export function delayed(at: Date, now: number) {
  return ageBand(at, now).days >= thresholds.Red.start;
}
export const activeKinds = ["raise", "follow"];
