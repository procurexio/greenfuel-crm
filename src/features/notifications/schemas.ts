import { z } from "zod";
export const address = z.string().trim().toLowerCase().pipe(z.email().max(254));
// Proposed routing only. These events are deliberately absent from the outbox allowlist and SMTP worker.
export const rtpMailPolicy = {
  RTP_SUBMITTED: { recipient: "PLANT_ADMIN", enabled: false },
  RTP_APPROVED: { recipient: "FIELD_ENGINEER", enabled: false },
  RTP_REJECTED: { recipient: "FIELD_ENGINEER", enabled: false },
} as const;
