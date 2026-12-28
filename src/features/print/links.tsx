import type { Paper } from "./schemas";
const names: Record<Paper, string> = {
  job: "Job sheet",
  grn: "GRN",
  challan: "Delivery challan",
};
// Links to the papers that already exist for a case.
export function Papers({ id, kinds }: { id: string; kinds: Paper[] }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">Print or save as PDF</span>
      {kinds.map((kind) => (
        <a
          key={kind}
          className="secondary"
          href={"/print/" + kind + "?id=" + id}
          target="_blank"
          rel="noreferrer"
        >
          {names[kind]}
        </a>
      ))}
    </div>
  );
}
