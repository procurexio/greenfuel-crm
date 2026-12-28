import type { Action } from "./schemas";
// Field name, label and whether the technician must fill it in.
export type Field = [name: string, label: string, required?: boolean];
export const forms: Record<
  Action,
  { title: string; help?: string; button: string; fields: Field[] }
> = {
  inspect: { title: "Start diagnosis", button: "Start diagnosis", fields: [] },
  diagnose: {
    title: "Record what is wrong",
    help: "Saves the diagnosis so the repair can start.",
    button: "Save diagnosis",
    fields: [
      ["fault", "What is the fault?", true],
      ["cause", "What probably caused it?", true],
      ["condition", "Condition of the product", true],
      ["findings", "What did you check?", true],
      ["recommendation", "What repair do you recommend?", true],
      ["requiredParts", "Parts you expect to need"],
    ],
  },
  ready: {
    title: "Mark ready to send",
    help: "Next you enter the delivery challan.",
    button: "Mark ready",
    fields: [["remarks", "Packing or handling notes", true]],
  },
  start: {
    title: "Start the repair",
    help: "The technician begins work now.",
    button: "Start repair",
    fields: [],
  },
  complete: {
    title: "The repair is finished",
    help: "Sends the product to quality check.",
    button: "Finish repair",
    fields: [
      ["work", "What was repaired?", true],
      ["result", "How does it work now?", true],
      ["components", "Components repaired or replaced"],
      ["changes", "Other changes made"],
      ["observations", "Observations"],
      ["remarks", "Final remarks", true],
    ],
  },
  part: {
    title: "Add a part used",
    help: "One entry for each part.",
    button: "Add part",
    fields: [
      ["part", "Part name", true],
      ["quantity", "Quantity", true],
      ["unit", "Unit, such as pcs or m"],
      ["code", "Part code"],
      ["removed", "Old component removed"],
      ["reason", "Why was it needed?", true],
    ],
  },
  work: {
    title: "Add a work note",
    help: "Progress so far. The repair stays open.",
    button: "Save note",
    fields: [
      ["work", "What did you do?", true],
      ["components", "Components repaired or replaced"],
      ["changes", "Other changes made"],
      ["observations", "Observations"],
    ],
  },
  wait: {
    title: "Pause, waiting for parts",
    help: "The Plant Admin can see what is missing.",
    button: "Pause repair",
    fields: [
      ["part", "Which part is missing?", true],
      ["quantity", "Quantity", true],
      ["unit", "Unit, such as pcs or m"],
      ["code", "Part code"],
      ["expected", "Expected date"],
      ["reason", "Why is it needed?", true],
    ],
  },
  resume: {
    title: "The parts arrived",
    help: "Continue the repair.",
    button: "Resume repair",
    fields: [],
  },
  pass: {
    title: "Passed",
    help: "The product works and can go back.",
    button: "Save as passed",
    fields: [
      ["checks", "What did you test?", true],
      ["result", "Test result", true],
      ["observations", "Observations", true],
    ],
  },
  fail: {
    title: "Failed",
    help: "The product goes back for rework.",
    button: "Save as failed",
    fields: [
      ["reason", "Why did it fail?", true],
      ["checks", "What did you test?", true],
      ["result", "Test result", true],
      ["observations", "Observations", true],
    ],
  },
  review: {
    title: "Ask the Plant Admin to decide",
    help: "For products that cannot or should not be repaired.",
    button: "Send for decision",
    fields: [
      ["findings", "What did you find?", true],
      ["reason", "What needs a decision?", true],
    ],
  },
};
// The forms are listed in working order, so the normal next action always comes first.
export const order = Object.keys(forms);
