import type { Role } from "@/generated/prisma/enums";
export const roleNames: Record<Role, string> = {
  APPLICATION_ADMIN: "Application Administrator",
  DEVELOPER: "Developer",
  PLANT_ADMIN: "Plant Admin",
  FIELD_ENGINEER: "Field Engineer",
  PLANT_TEAM: "Plant Team",
  BRC: "Repair Centre",
};
