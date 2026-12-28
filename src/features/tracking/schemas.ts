import { z } from "zod";
export const rating = z.object({
  token: z.string().max(100),
  score: z.coerce.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .max(1000)
    .default("")
    .transform((v) => v || null),
});
export const scores = ["Very poor", "Poor", "Okay", "Good", "Very good"];
// What a customer reads. No plant jargon, no names.
const stages: Record<string, [string, string]> = {
  NEW: [
    "We have received your complaint",
    "Our service team is reviewing it. We will arrange an engineer visit.",
  ],
  VISIT_SCHEDULED: [
    "Engineer visit booked",
    "Please keep the product and its papers ready.",
  ],
  RESOLVED_SITE: [
    "Fixed at your site",
    "We are checking the report before we finish the case.",
  ],
  DISPATCHED: [
    "On its way back to you",
    "The product has left our plant with the courier.",
  ],
  DELIVERED: [
    "Delivered",
    "We are checking the papers before we finish the case.",
  ],
};
const groups: [string[], [string, string]][] = [
  [
    ["ASSIGNED", "FOLLOW_UP", "CUSTOMER_UNAVAILABLE"],
    [
      "An engineer will arrange a visit",
      "The engineer contacts you to agree the date.",
    ],
  ],
  [
    ["RTP_RECOMMENDED", "RTP_PENDING"],
    [
      "The engineer recommends a repair at our plant",
      "We are reviewing this and will tell you the next step.",
    ],
  ],
  [
    ["RTP_APPROVED", "PICKUP_PENDING", "DROP_OFF_PENDING"],
    [
      "The product will come to our plant",
      "Our team contacts you about the collection or drop-off.",
    ],
  ],
  [
    ["PICKED_UP", "RECEIVED"],
    ["The product is with us", "It goes to our Repair Centre next."],
  ],
  [
    ["QC_PASSED", "READY_DISPATCH"],
    [
      "Getting ready to send back",
      "We are packing it and booking the courier.",
    ],
  ],
];
export function publicStage(
  status: string,
  outcome?: string | null,
): [string, string] {
  if (status === "CLOSED")
    return outcome === "CANCELLED"
      ? ["Cancelled", "This complaint was cancelled. Call us if that is wrong."]
      : outcome === "SETTLED"
        ? ["Settled", "This complaint was settled with you."]
        : ["Completed", "Thank you for your patience."];
  return (
    stages[status] ??
    groups.find(([list]) => list.includes(status))?.[1] ?? [
      "Being repaired",
      "Your product is at our Repair Centre.",
    ]
  );
}
export const messageNames: Record<string, string> = {
  registered: "Complaint received",
  visit: "Visit booked",
  repair: "Repair at the plant",
  dispatched: "Sent to the customer",
  closed: "Completed, with rating",
  link: "Tracking link",
};
export const messageProblems: Record<string, string> = {
  TEST_MODE:
    "Not sent. This is a test system. It sends only to EMAIL_TEST_RECIPIENT.",
  OLD: "Not sent. It waited for more than a day.",
  CHANGED: "Not sent. The case had already moved on.",
  LOGIN: "Not sent. The mail server refused the login.",
  FAILED: "Not sent. The mail server did not accept it.",
};
