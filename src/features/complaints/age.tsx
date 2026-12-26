import { ageBand } from "./schemas";
export function Age({ at }: { at: Date }) {
  const { days, band } = ageBand(at);
  return (
    <span
      className={
        band === "Green"
          ? "text-green-800"
          : band === "Yellow"
            ? "text-yellow-800"
            : band === "Red"
              ? "text-red-700"
              : "rounded bg-red-800 px-2 text-white"
      }
    >
      {days}d · {band}
    </span>
  );
}
