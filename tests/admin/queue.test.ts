import { vi, it, expect } from "vitest";
import { chromium } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFile } from "node:fs/promises";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { QueueView } from "@/features/assignments/queue-view";
import { Report, Schedule } from "@/features/field-visits/forms";
vi.mock("@/app/complaints/rtp/actions", () => ({ saveRtp: vi.fn() }));
vi.mock("@/app/my-complaints/actions", () => ({ submitVisit: vi.fn() }));
it("fits the assigned complaint card and protected link at phone width", async () => {
  const id = crypto.randomUUID();
  const date = new Date();
  const html = renderToStaticMarkup(
    createElement(QueueView, {
      now: date.getTime(),
      id: undefined,
      visits: null,
      rows: [
        {
          id,
          closures: [],
          assignedAt: date,
          registeredAt: date,
          reference: "GF-0123456789ABCDEF",
          customer: "Synthetic customer",
          location: "Synthetic site",
          model: "Synthetic model",
          serial: "0".repeat(128),
          issue: "Reported issue",
          detail: null,
          status: "ASSIGNED",
        },
      ],
      q: "",
      page: 1,
      status: "",
      more: false,
    }),
  );
  const context = { id, assignmentId: crypto.randomUUID(), version: 3 };
  const forms =
    renderToStaticMarkup(
      createElement(Report, {
        context,
        scheduled: "2026-12-26",
        issue: "Synthetic",
      }),
    ) +
    renderToStaticMarkup(
      createElement(Schedule, {
        context,
        reschedule: true,
        date: "2026-12-26",
      }),
    );
  const from = "src/app/globals.css";
  const { css } = await postcss([tailwind()]).process(
    await readFile(from, "utf8"),
    { from },
  );
  const browser = await chromium.launch({ channel: "msedge" });
  try {
    const page = await browser.newPage({
      viewport: { width: 320, height: 800 },
    });
    await page.setContent(
      '<main class="admin grid gap-6 p-4">' + html + forms + "</main>",
    );
    await page.addStyleTag({ content: css });
    await page.locator("summary").first().click();
    await page.locator("summary").last().click();
    expect(await page.locator('input[name="actualDate"]').isVisible()).toBe(
      true,
    );
    expect(
      await page
        .getByRole("link", { name: "View complaint" })
        .getAttribute("href"),
    ).toBe("/my-complaints?id=" + id);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  } finally {
    await browser.close();
  }
}, 30000);
