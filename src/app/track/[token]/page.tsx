import { Busy, track } from "@/features/tracking/service";
import { DeadLink, TrackView } from "@/features/tracking/view";
// Public and read only. There is no form or action here on purpose.
export const metadata = {
  title: "Your complaint | GreenFuel",
  referrer: "no-referrer" as const,
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const data = await track(token).catch((error) => {
    if (error instanceof Busy) return "busy" as const;
    throw error;
  });
  if (!data || data === "busy") return <DeadLink busy={data === "busy"} />;
  return <TrackView data={data} />;
}
