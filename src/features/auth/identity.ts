import type { Role } from "../../generated/prisma/enums";
export type Grant = { role: Role; plantId: string | null; plantName?: string };
export type Identity = {
  id: string;
  displayName: string;
  active: boolean;
  grants: readonly Grant[];
};
