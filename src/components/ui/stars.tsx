export function Stars({ score }: { score: number }) {
  return (
    <span role="img" aria-label={score + " out of 5 stars"} className="text-lg">
      <span aria-hidden className="text-amber-600">
        {"★".repeat(score)}
      </span>
      <span aria-hidden className="text-[#c2cfc7]">
        {"★".repeat(5 - score)}
      </span>
    </span>
  );
}
