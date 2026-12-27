import { thresholds } from "./clock";
// Proposed only. The supervised outbox must not accept these types until routing is approved.
export const slaMailPolicy = {
  SLA_OVERDUE: { enabled: false, day: thresholds.Red.start },
  SLA_CRITICAL: { enabled: false, day: thresholds["Critical Red"].start },
  SLA_REMINDER: { enabled: false, interval: null },
} as const;
