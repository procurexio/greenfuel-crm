import type { Role } from "@/generated/prisma/enums";
// What a new employee reads on the first day. The web page and the mobile app show this same text.
export type Guide = { intro: string; steps: { title: string; text: string }[] };
const everyone = {
  title: "Watch the bell",
  text: "It tells you when something is new for you. Tap a line to open the case.",
};
export const guides: Partial<Record<Role, Guide>> = {
  APPLICATION_ADMIN: {
    intro: "You set up GreenFuel CRM and keep it running for every plant.",
    steps: [
      {
        title: "Set up the plants",
        text: "Add zones, states and plants, then the product models.",
      },
      {
        title: "Invite the Plant Admins",
        text: "One for each plant. They invite their own team.",
      },
      {
        title: "Choose the messages",
        text: "Decide which events go out by email and to phones.",
      },
    ],
  },
  PLANT_ADMIN: {
    intro: "You look after every complaint of your plant, from start to end.",
    steps: [
      {
        title: "Invite your team",
        text: "Add engineers, plant team and Repair Centre under Employees.",
      },
      {
        title: "Work from top to bottom",
        text: "Your list shows what needs you now, the most urgent first.",
      },
      {
        title: "Follow the next step",
        text: "Each case has one next step. Assign, approve, decide or close.",
      },
    ],
  },
  FIELD_ENGINEER: {
    intro: "You visit customers and record what you find.",
    steps: [
      {
        title: "Arrange the visit",
        text: "Call the customer and book a date for each new case.",
      },
      {
        title: "Record the visit",
        text: "Write down the serial number, what you found and the result.",
      },
      everyone,
    ],
  },
  PLANT_TEAM: {
    intro: "You bring products in and hand them to the Repair Centre.",
    steps: [
      {
        title: "Collect or receive",
        text: "Record each product when you collect it or when it arrives.",
      },
      {
        title: "Enter the GRN",
        text: "Check the serial number, then hand the product over.",
      },
      everyone,
    ],
  },
  BRC: {
    intro: "You repair products and send them back to the customer.",
    steps: [
      {
        title: "Diagnose and repair",
        text: "Record what is wrong, the work and the parts you used.",
      },
      {
        title: "Check and send",
        text: "After the quality check, make the challan and dispatch it.",
      },
      everyone,
    ],
  },
};
