import { mkdir, writeFile } from "node:fs/promises";
import { events } from "../src/features/notifications/server/registry.ts";
import {
  renderEmail,
  acknowledgment,
} from "../src/features/notifications/templates/email.ts";
const dir = "private/email-previews";
await mkdir(dir, { recursive: true });
for (const e of events) {
  const message = renderEmail("event", "https://crm.example.invalid", {
    type: e.type,
    reference: "GF-SAMPLE",
    path: "/complaints?id=00000000-0000-4000-8000-000000000001",
  });
  await writeFile(dir + "/" + e.type + ".html", message.html);
  await writeFile(dir + "/" + e.type + ".txt", message.text);
}
for (const kind of ["Customer", "Dealer"] as const)
  await writeFile(
    dir + "/" + kind + ".html",
    acknowledgment(kind, "GF-SAMPLE").html,
  );
