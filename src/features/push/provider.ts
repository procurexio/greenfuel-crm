import "server-only";
// The only file that knows the push service. Another one, such as direct FCM and APNs, needs the
// same two functions and nothing else changes.
export type PushMessage = {
  id: string;
  token: string;
  title: string;
  body: string;
  channel: string;
  urgent: boolean;
  badge: number;
  data: Record<string, string>;
};
export type Outcome =
  | { state: "accepted"; providerId: string }
  | { state: "gone" }
  | { state: "retry"; reason: string }
  | { state: "failed"; reason: string };
export type Receipt = "ok" | "gone" | "waiting" | { failed: string };
export type PushProvider = {
  send(messages: PushMessage[]): Promise<Outcome[]>;
  receipts(ids: string[]): Promise<Map<string, Receipt>>;
};
// Expo Push Service. It holds the Google and Apple credentials, so this server stores none.
const origin = "https://exp.host/--/api/v2/push/";
export const batchSize = 100;
export const isPushToken = (token: string) =>
  /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,200}\]$/.test(token);
type Ticket = { status: string; id?: string; details?: { error?: string } };
const code = (t: Ticket) => (t.details?.error ?? "Rejected").slice(0, 64);
export function expo(accessToken?: string, call = fetch): PushProvider {
  async function post(path: string, body: unknown) {
    const answer = await call(origin + path, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(accessToken && { Authorization: "Bearer " + accessToken }),
      },
      body: JSON.stringify(body),
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
    if (!answer.ok)
      throw Object.assign(Error("Push service"), {
        code: "HTTP" + answer.status,
      });
    return ((await answer.json()) as { data?: unknown }).data;
  }
  return {
    async send(messages) {
      let tickets: Ticket[];
      try {
        tickets = (await post(
          "send",
          messages.map((m) => ({
            to: m.token,
            title: m.title,
            body: m.body,
            data: m.data,
            badge: m.badge,
            sound: "default",
            channelId: m.channel,
            priority: m.urgent ? "high" : "default",
            // After a day the news is old, and the bell still has it.
            ttl: 86_400,
          })),
        )) as Ticket[];
        if (!Array.isArray(tickets) || tickets.length !== messages.length)
          throw Object.assign(Error("Push service"), { code: "ANSWER" });
      } catch (error) {
        const reason = String((error as { code?: string }).code ?? "NETWORK");
        const permanent = /^HTTP4(?!08|29)/.test(reason);
        return messages.map(() => ({
          state: permanent ? "failed" : "retry",
          reason: reason.slice(0, 64),
        }));
      }
      return tickets.map((t): Outcome =>
        t.status === "ok" && t.id
          ? { state: "accepted", providerId: t.id }
          : code(t) === "DeviceNotRegistered"
            ? { state: "gone" }
            : code(t) === "MessageRateExceeded"
              ? { state: "retry", reason: code(t) }
              : { state: "failed", reason: code(t) },
      );
    },
    async receipts(ids) {
      const data = ((await post("getReceipts", { ids })) ?? {}) as Record<
        string,
        Ticket
      >;
      return new Map(
        ids.map((id): [string, Receipt] => {
          const r = Object.hasOwn(data, id) ? data[id] : null;
          return [
            id,
            !r
              ? "waiting"
              : r.status === "ok"
                ? "ok"
                : code(r) === "DeviceNotRegistered"
                  ? "gone"
                  : { failed: code(r) },
          ];
        }),
      );
    },
  };
}
// Off unless someone switched it on for this process.
export function pushProvider(env: NodeJS.ProcessEnv) {
  return env.PUSH_NOTIFICATIONS_ENABLED === "true"
    ? expo(env.EXPO_ACCESS_TOKEN || undefined)
    : null;
}
