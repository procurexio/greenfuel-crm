import { it, expect, vi } from "vitest";
import { submission } from "@/features/dealer-intake/schema";
import {
  credential,
  digest,
  registrationUrl,
} from "@/features/dealer-intake/credential";
vi.mock("server-only", () => ({}));
const data = {
  requestId: crypto.randomUUID(),
  credential: "dealer_1",
  website: "",
  name: "Synthetic",
  phone: "9999999999",
  alternate: "",
  email: "",
  address: "Example",
  city: "City",
  state: "State",
  postalCode: "123456",
  model: "",
  serial: "",
  purchaseDate: "",
  invoiceRef: "",
  description: "Fault",
  remarks: "",
};
it("accepts unknown product and rejects private fields, traps and malformed details", () => {
  expect(submission.parse(data).credential).toBe("DEALER_1");
  for (const extra of [
    { plantId: crypto.randomUUID() },
    { creatorId: "1" },
    { website: "trap" },
    { phone: "hi" },
    { description: "x".repeat(3001) },
    { email: "invalid" },
    { serial: "\0" },
    { credential: "qr:bad" },
  ])
    expect(submission.safeParse({ ...data, ...extra }).success).toBe(false);
});
it("derives separate opaque QR secrets and enforces production HTTPS", () => {
  try {
    vi.stubEnv("DEALER_QR_KEY", "a".repeat(64));
    const id = crypto.randomUUID(),
      token = credential(id);
    expect(token).toHaveLength(43);
    expect(digest(token)).not.toBe(token);
    expect(credential(crypto.randomUUID())).not.toBe(token);
    vi.stubEnv("CRM_ENV", "production");
    vi.stubEnv("APP_URL", "http://127.0.0.1:3000");
    expect(() => registrationUrl()).toThrow();
  } finally {
    vi.unstubAllEnvs();
  }
});
