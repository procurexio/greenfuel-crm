import { Panel } from "@/components/ui/panel";
import { Stars } from "@/components/ui/stars";
import { RatingForm } from "@/features/tracking/rating-form";
import { Busy, rateable } from "@/features/tracking/service";
import { DeadLink, PublicFrame } from "@/features/tracking/view";
export const metadata = {
  title: "Rate our service | GreenFuel",
  referrer: "no-referrer" as const,
};
export default async function Page({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const data = await rateable(token).catch((error) => {
    if (error instanceof Busy) return "busy" as const;
    throw error;
  });
  if (!data || data === "busy") return <DeadLink busy={data === "busy"} />;
  return (
    <PublicFrame>
      <p className="hint">
        {data.product}, complaint {data.reference}
      </p>
      {data.score ? (
        <Panel title="Your rating">
          <Stars score={data.score} />
          <p>Thank you. Your answer helps us improve.</p>
        </Panel>
      ) : data.open ? (
        <RatingForm token={token} />
      ) : (
        <Panel title="Not finished yet">
          <p>You can rate our service once the complaint is completed.</p>
        </Panel>
      )}
    </PublicFrame>
  );
}
