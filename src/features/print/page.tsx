import "server-only";
import type { PaperPage } from "../mobile/contract";
import { papers } from "./schemas";
import type { PaperData } from "./service";
import { PaperSheet } from "./view";
// The phone prints a page of its own, without the style sheet of the web application. These few
// rules give the sheet the same look. Nothing is loaded from anywhere, and there is no script.
const css = `
@page{size:A4;margin:14mm}
*{box-sizing:border-box}
body{margin:0;font:13px/1.45 system-ui,-apple-system,Roboto,sans-serif;color:#16241d;
-webkit-print-color-adjust:exact;print-color-adjust:exact}
article{display:block}
header{display:flex;justify-content:space-between;gap:16px;border-bottom:2px solid #16241d;padding-bottom:14px}
header>div:last-child{text-align:right}
header span{display:inline-flex;align-items:center;gap:9px;font-size:18px;font-weight:600}
header p{margin:3px 0 0}
h1{margin:0;font-size:22px}
h2{margin:18px 0 6px;font-size:13px}
table{width:100%;border-collapse:collapse}
tr{break-inside:avoid}
th,td{border:1px solid #dbe5df;padding:7px;text-align:left;vertical-align:top;overflow-wrap:anywhere;white-space:pre-wrap}
th{font-weight:600}
tbody th{width:44mm}
thead th{background:#f0f4f1}
.h-40{height:40mm;border:1px solid #dbe5df}
.grid-cols-3{display:grid;grid-template-columns:repeat(3,1fr);gap:28px;padding-top:56px;break-inside:avoid}
.grid-cols-3 p{margin:0;border-top:1px solid #16241d;padding-top:5px}
.grid-cols-3 span{display:block;font-size:11px;color:#4f635a}
footer{padding-top:22px;font-size:11px;color:#4f635a}
`;
export async function paperPage(data: PaperData): Promise<PaperPage> {
  // Next does not allow a direct import of this module in the app folder.
  const { renderToStaticMarkup } = await import("react-dom/server");
  const title = papers[data.kind] + " " + data.c.reference;
  return {
    title,
    html:
      '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">' +
      renderToStaticMarkup(<title>{title}</title>) +
      "<style>" +
      css +
      "</style></head><body>" +
      renderToStaticMarkup(<PaperSheet data={data} />) +
      "</body></html>",
  };
}
