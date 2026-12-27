import { it, expect, vi } from "vitest";
import ExcelJS from "exceljs";
import { bounds, filters } from "@/features/reports/schemas";
import { workbook } from "@/features/reports/workbook";
vi.mock("server-only", () => ({}));
it("uses Kolkata midnight and inclusive calendar months", () => {
  const now = new Date("2026-12-31T18:30Z");
  expect(bounds(filters.parse({ period: "month" }), now)).toEqual({
    from: "2027-01-01",
    to: "2027-01-31",
  });
  expect(bounds(filters.parse({ period: "previous" }), now)).toEqual({
    from: "2026-12-01",
    to: "2026-12-31",
  });
  expect(bounds(filters.parse({ period: "year" }), new Date(+now - 1)).to).toBe(
    "2026-12-31",
  );
  for (const bad of [
    { period: "custom", from: "2026-02-01", to: "2026-01-01" },
    { columns: "password" },
    { report: "constructor" },
  ])
    expect(filters.safeParse(bad).success).toBe(false);
});
it("preserves untrusted spreadsheet strings without formulas", async () => {
  const values = ["=1+2", "+1", "-3", "@SUM(1)", "\t=2", "00002"];
  const file = await workbook({
    rows: values.map((Serial) => ({ Serial })),
    period: { from: "", to: "" },
    now: new Date(),
    f: { report: "lifecycle" },
    summary: { Rows: values.length },
  });
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(file.buffer as ArrayBuffer);
  values.forEach((v, i) =>
    expect(book.worksheets[0].getCell(i + 5, 1).value).toBe(v),
  );
});
it("keeps usable numeric part totals and protects decimals above Excel precision", async () => {
  const bytes = await workbook({
    f: { report: "parts" },
    rows: [{ Consumed: "1.5000" }, { Consumed: "12345678901234.5678" }],
    summary: { Rows: 2 },
    period: { from: "", to: "" },
    now: new Date(),
  });
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(bytes.buffer as ArrayBuffer);
  expect(book.worksheets[0].getCell("A5").value).toBe(1.5);
  expect(book.worksheets[0].getCell("A6").value).toBe("12345678901234.5678");
});
