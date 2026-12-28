import "server-only";
import { size } from "./schemas";
// One more than a page, so the screen knows whether there is a next one.
export const history = (page: number) => ({
  skip: (page - 1) * size,
  take: size + 1,
  orderBy: [{ occurredAt: "desc" as const }, { id: "desc" as const }],
  select: {
    id: true,
    action: true,
    occurredAt: true,
    actor: { select: { displayName: true } },
  },
});
