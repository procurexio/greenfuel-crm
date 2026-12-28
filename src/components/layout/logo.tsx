// The mark of this CRM, separate from the company logo: a service loop around a power bolt,
// ending in a leaf. Keep src/app/icon.svg in step with it.
const loop = "M27.5 7.2A17.5 17.5 0 1 0 41 21";
const bolt = "M25.8 13.5 15.5 26h6.7L20.2 35 31.5 22h-7Z";
const leaf = "M45.5 3C36.5 3 32 7.5 32 17C41 17 45.5 12 45.5 3Z";
export function Logo({
  name = "GreenFuel CRM",
  onDark,
  large,
}: {
  name?: string;
  onDark?: boolean;
  large?: boolean;
}) {
  const size = large ? 40 : 30;
  const main = onDark ? "#fff" : "#166534";
  return (
    <span
      className={
        "inline-flex items-center font-semibold tracking-tight " +
        (large ? "gap-3 text-2xl" : "gap-2.5 text-lg")
      }
    >
      <svg
        aria-hidden
        width={size}
        height={size}
        viewBox="0 0 48 48"
        className="shrink-0"
      >
        <path
          fill="none"
          stroke={main}
          strokeWidth="5.5"
          strokeLinecap="round"
          d={loop}
        />
        <path fill={main} d={bolt} />
        <path fill={onDark ? "#bef08d" : "#5fae3b"} d={leaf} />
      </svg>
      {name}
    </span>
  );
}
