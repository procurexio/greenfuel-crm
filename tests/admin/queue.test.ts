import { vi, it, expect } from "vitest";
import { chromium } from "@playwright/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFile } from "node:fs/promises";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { QueueView } from "@/features/assignments/queue-view";
import { nextStep } from "@/features/journey/steps";
import { Report, Schedule } from "@/features/field-visits/forms";
vi.mock("server-only", () => ({}));
vi.mock("@/app/complaints/rtp/actions", () => ({ saveRtp: vi.fn() }));
vi.mock("@/app/my-complaints/actions", () => ({ submitVisit: vi.fn() }));
it("fits the assigned complaint card and protected link at phone width", async () => {
  const id = crypto.randomUUID();
  const date = new Date();
  const facts = {
    status: "ASSIGNED",
    portal: false,
    customer: true,
    unit: true,
    verified: true,
    reported: true,
    observed: null,
    grn: false,
    dc: false,
    plan: false,
  };
  const html = renderToStaticMarkup(
    createElement(QueueView, {
      now: date.getTime(),
      id: undefined,
      visits: null,
      today: "2026-12-26",
      rows: [
        {
          id,
          work: {
            id,
            requestId: null,
            reference: "GF-0123456789ABCDEF",
            status: "ASSIGNED",
            customer: "Synthetic customer",
            product: "Synthetic model",
            serial: "0".repeat(128),
            issue: "Reported issue",
            phone: "9999999999",
            place: "Synthetic site",
            plant: "Synthetic",
            engineer: "Synthetic engineer",
            registeredAt: date,
            due: null,
            time: null,
            facts,
            step: nextStep(facts),
          },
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
        today: "2026-12-26",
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
    expect(await page.locator('input[name="actualDate"]').isVisible()).toBe(
      true,
    );
    expect(
      await page
        .getByRole("link", { name: "Schedule visit" })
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
