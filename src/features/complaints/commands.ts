import "server-only";
import { verifyIntake } from "../dealer-intake/review";
import { escalate } from "../sla/service";
import { decide } from "../decisions/service";
import { actions as decisions } from "../decisions/schemas";
import { manageAssignment } from "../assignments/service";
import { review } from "./lifecycle";
import { saveComplaint } from "./service";
// Which service handles a complaint command. The web form and the mobile API share it.
export function complaintCommand(action: unknown) {
  const name = String(action);
  return name === "escalate"
    ? escalate
    : name === "verify"
      ? verifyIntake
      : ["close", "reopen", "cancel", "settle"].includes(name)
        ? review
        : ["assign", "recover"].includes(name)
          ? manageAssignment
          : decisions.includes(name)
            ? decide
            : saveComplaint;
}
