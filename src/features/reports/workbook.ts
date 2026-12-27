import "server-only";
import { dateColumns } from "./schemas";
import ExcelJS from "exceljs";
import { reports, timezone, type Row, type Report } from "./schemas";
export async function workbook(data: {
  rows: Row[];
  now: Date;
  f: { report: Report };
  period: { from: string; to: string };
  summary: Row;
}) {
  const book = new ExcelJS.Workbook();
  const title = reports[data.f.report];
  const sheet = book.addWorksheet(title, {
    views: [{ state: "frozen", ySplit: 4, xSplit: 1 }],
  });
  const keys = Object.keys(data.rows[0] ?? { Result: null });
  sheet.addRow([title]);
  sheet.addRow([
    data.period.from
      ? data.period.from + " through " + data.period.to
      : "All dates",
    "Generated " +
      data.now.toLocaleString("en-IN", { timeZone: timezone }) +
      " " +
      timezone,
  ]);
  sheet.addRow(Object.entries(data.summary).map(([k, v]) => k + " · " + v));
  sheet.addRow(keys);
  const widths = keys.map((k) => Math.max(16, k.length + 3));
  for (const source of data.rows) {
    const row = sheet.addRow(
      keys.map((k) => {
        const value = source[k];
        // Keep exact decimal text when Excel's 15 significant digits would lose precision.
        if (
          (k === "Quantity" || k === "Consumed") &&
          typeof value === "string" &&
          /^\d+(\.\d+)?$/.test(value) &&
          value.replace(".", "").replace(/0+$/, "").length <= 15
        )
          return Number(value);
        return value;
      }),
    );
    row.eachCell((cell, i) => {
      const v = cell.value;
      if (typeof v === "string") cell.numFmt = "@";
      if (v instanceof Date)
        cell.numFmt = dateColumns.has(keys[i - 1])
          ? "yyyy-mm-dd"
          : "yyyy-mm-dd hh:mm";
      if (typeof v === "number")
        cell.numFmt = Number.isInteger(v) ? "#,##0" : "#,##0.00##";
      widths[i - 1] = Math.max(
        widths[i - 1],
        v instanceof Date ? 22 : Math.min(46, String(v).length + 3),
      );
      if (row.number % 2 === 0)
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFEFF7F4" },
        };
    });
  }
  widths.forEach(
    (w, i) => (sheet.getColumn(i + 1).width = i === 0 ? Math.max(w, 32) : w),
  );
  for (const n of [1, 4]) {
    const row = sheet.getRow(n);
    row.height = 24;
    row.eachCell((c) => {
      c.font = { bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF105640" },
      };
      c.alignment = { vertical: "middle" };
    });
  }
  if (!data.rows.length) sheet.addRow(["No matching records"]);
  else
    sheet.autoFilter = {
      from: { row: 4, column: 1 },
      to: { row: 4, column: keys.length },
    };
  return new Uint8Array(await book.xlsx.writeBuffer());
}
