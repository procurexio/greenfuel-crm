// Writes every email with made-up data to private/email-previews. Sends nothing.
import { mkdir, writeFile } from "node:fs/promises";
import { events } from "../src/features/notifications/server/registry.ts";
import {
  customerMail,
  passwordMail,
  renderEmail,
} from "../src/features/notifications/templates/email.ts";
const dir = "private/email-previews";
const origin = "https://crm.example.invalid";
await mkdir(dir, { recursive: true });
const save = async (name: string, m: { html: string; text: string }) => {
  await writeFile(dir + "/" + name + ".html", m.html);
  await writeFile(dir + "/" + name + ".txt", m.text);
};
for (const e of events)
  await save(
    e.type,
    renderEmail("event", origin, {
      type: e.type,
      reference: "GF-SAMPLE",
      path: "/complaints?id=00000000-0000-4000-8000-000000000001",
    }),
  );
for (const kind of [
  "registered",
  "link",
  "visit",
  "repair",
  "dispatched",
  "closed",
])
  await save(
    "customer-" + kind,
    customerMail({
      kind,
      dealer: false,
      reference: "GF-SAMPLE",
      product: "Sample pack",
      visit: "1 Jan 2030, 11:00",
      courier: "Sample courier",
      tracking: "SAMPLE123",
      expected: "4 Jan 2030",
      link: origin + "/track/sample",
    }),
  );
for (const purpose of ["invite", "reset"] as const)
  await save(
    "password-" + purpose,
    passwordMail({
      name: "Sample Person",
      loginKey: "sample.person",
      purpose,
      hours: 24,
      link: origin + "/set-password?token=sample",
    }),
  );
