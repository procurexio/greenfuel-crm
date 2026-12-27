import { thresholds } from "./clock";
// Initial defaults only. Runtime threshold settings are stored in mail_policy.
export const slaMailPolicy = {
  SLA_OVERDUE: { enabled: false, day: thresholds.Red.start },
  SLA_CRITICAL: { enabled: false, day: thresholds["Critical Red"].start },
  SLA_REMINDER: { enabled: false, interval: null },
} as const;
