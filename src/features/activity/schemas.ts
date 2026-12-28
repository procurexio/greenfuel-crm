import { z } from "zod";
import { roleNames } from "@/config/roles";
import { mailReasons } from "../passwords/schemas";
export const areas = {
  cases: "Cases",
  people: "Employees and access",
  signins: "Sign-ins",
  records: "Customers, dealers and products",
  setup: "Plants, zones, states and email",
} as const;
export type Area = keyof typeof areas;
export const filters = z.object({
  q: z.string().trim().max(100).catch(""),
  area: z.enum(["", ...(Object.keys(areas) as Area[])]).catch(""),
  from: z.union([z.iso.date(), z.literal("")]).catch(""),
  to: z.union([z.iso.date(), z.literal("")]).catch(""),
  page: z.coerce.number().int().min(1).max(10000).catch(1),
});
const sentences: Record<string, string> = {
  "session.login": "Signed in",
  "session.logout": "Signed out",
  "session.code.sent": "Was sent a sign-in code",
  "session.code.wrong": "Entered a wrong sign-in code",
  "administrator.email": "Set the administrator's email on the server",
  "administrator.password": "Set a new password on the server",
  "developer.created": "Added a developer on the server",
  "developer.removed": "Removed a developer on the server",
  "system.error.solved": "Marked an error as solved",
  "employee.email.cleared":
    "Email removed because another employee has the same one",
  "session.denied": "Sign-in was refused",
  "session.ended.own": "Signed out their other devices",
  "administrator.bootstrap": "Created the first administrator",
  "employee.created": "Added an employee",
  "employee.edit": "Changed an employee's profile",
  "employee.email.changed": "Changed an employee's email address",
  "employee.activate": "Reactivated an employee",
  "employee.deactivated": "Deactivated an employee",
  "employee.revoke": "Signed an employee out everywhere",
  "employee.password.changed": "Changed their own password",
  "employee.password.chosen": "Chose a password from a link",
  "employee.password.invite": "Made an invitation link",
  "employee.password.reset": "Made a password reset link",
  "employee.password.forgot": "Used “Forgot password?”",
  "employee.password.mail.sent": "Password email was sent",
  "complaint.create": "Registered a complaint",
  "complaint.edit": "Edited contact or problem details",
  "complaint.identify": "Chose the product model",
  "complaint.associate": "Linked the product",
  "complaint.assigned": "Assigned an engineer",
  "complaint.reassigned": "Changed the engineer",
  "assignment.email.recovered": "Queued the assignment email again",
  "complaint.close": "Closed the complaint",
  "complaint.reopen": "Reopened the complaint",
  "complaint.cancel": "Cancelled the complaint",
  "complaint.settle": "Settled the complaint",
  "visit.schedule": "Scheduled a visit",
  "visit.reschedule": "Changed the visit date",
  "visit.report": "Recorded a visit",
  "rtp.submit": "Asked for plant repair",
  "rtp.approve": "Approved plant repair",
  "rtp.reject": "Rejected plant repair",
  "return.plan": "Planned the return",
  "return.pickup": "Collected the product",
  "return.failed": "Recorded a failed pickup",
  "return.gate": "Received the product at the gate",
  "return.grn": "Entered the GRN",
  "return.handover": "Handed the product to the Repair Centre",
  "repair.inspect": "Started the inspection",
  "repair.diagnose": "Recorded the diagnosis",
  "repair.start": "Started the repair",
  "repair.part": "Recorded a part",
  "repair.work": "Added a work note",
  "repair.wait": "Paused the repair for parts",
  "repair.resume": "Continued the repair",
  "repair.complete": "Finished the repair",
  "repair.pass": "Passed the quality check",
  "repair.fail": "Failed the quality check",
  "repair.ready": "Marked the product ready to send",
  "repair.review": "Asked the Plant Admin to decide",
  "shipping.dc": "Entered the delivery challan",
  "shipping.prepare": "Booked the courier",
  "shipping.dispatch": "Handed the product to the courier",
  "delivery.confirm": "Confirmed the delivery",
  "decision.serial.confirm": "Confirmed the serial number",
  "decision.serial.link": "Corrected the linked product",
  "decision.review.repair": "Decided to repair",
  "decision.review.return": "Decided to return without repair",
  "decision.visit.again": "Asked for another visit",
  "decision.delivery.problem": "Reported a delivery problem",
  "escalation.raise": "Raised an escalation",
  "escalation.follow": "Updated the escalation",
  "escalation.resolve": "Solved the escalation",
  "escalation.closure": "Escalation ended with the complaint",
  "dealer.submit": "Dealer registered a complaint",
  "dealer.route": "Moved a dealer to a plant",
  "dealer.unroute": "Moved a dealer away from a plant",
  "dealer.portal.enable": "Opened the complaint form for a dealer",
  "dealer.portal.disable": "Closed the complaint form for a dealer",
  "dealer.portal.generate": "Made a dealer QR code",
  "dealer.portal.rotate": "Replaced a dealer QR code",
  "dealer.portal.revoke": "Cancelled a dealer QR code",
  "dealer.portal.view": "Viewed a dealer QR code",
  "dealer.verify.customer": "Verified the customer",
  "dealer.verify.create": "Verified the customer and added them",
  "dealer.verify.unit": "Verified the product",
  "dealer.verify.register": "Verified the product and registered it",
  "dealer.verify.catalog": "Asked IT for a product model",
  "tracking.sent": "Emailed the tracking link",
  "employee.app.invite": "Made an app installation link",
  "employee.app.revoke": "Cancelled an app installation link",
  "employee.app.mail.sent": "App invitation was sent",
  "employee.app.mail.failed": "App invitation was not sent",
  "release.create": "Added an app build",
  "release.publish": "Published an app build",
  "release.withdraw": "Withdrew an app build",
  "release.minimum": "Changed the oldest app build that may be used",
};
const words: Record<string, string> = {
  create: "Added",
  save: "Saved",
  edit: "Changed",
  activate: "Reactivated",
  deactivate: "Deactivated",
  register: "Registered",
  link: "Linked",
  unlink: "Unlinked",
};
const things: Record<string, string> = {
  customer: "a customer",
  dealer: "a dealer",
  plant: "a plant",
  zone: "a zone",
  state: "a state",
  model: "a product model",
  unit: "a product unit",
};
const plain = (v: string) => v.replaceAll(/[._]/g, " ").trim();
export function describe(action: string) {
  if (sentences[action]) return sentences[action];
  const [first, second = "", ...rest] = action.split(".");
  if (first === "rating") return "Customer gave " + second + " of 5 stars";
  if (action.startsWith("employee.password.mail."))
    return (
      mailReasons[rest[1] as keyof typeof mailReasons] ??
      "Password email was not sent"
    );
  if (/^employee[.](grant|end)[.]/.test(action))
    return (
      (second === "grant" ? "Gave the role " : "Ended the role ") +
      (roleNames[rest[0] as keyof typeof roleNames] ?? plain(rest[0]))
    );
  if (first === "report")
    return "Downloaded a report: " + plain(rest.join(" "));
  if (first === "push")
    return (
      (second === "enable" ? "Switched on push: " : "Switched off push: ") +
      plain(rest.join(" "))
    );
  if (first === "mail")
    return second === "retry"
      ? "Queued an email again"
      : (second === "enable" ? "Switched on email: " : "Switched off email: ") +
          plain(rest.join(" "));
  if (things[first] && words[second])
    return words[second] + " " + things[first];
  return plain(action).replace(/^./, (c) => c.toUpperCase());
}
