import "server-only";
export const history = {
  take: 25,
  orderBy: [{ occurredAt: "desc" as const }, { id: "desc" as const }],
  select: {
    id: true,
    action: true,
    occurredAt: true,
    actor: { select: { displayName: true } },
  },
};
