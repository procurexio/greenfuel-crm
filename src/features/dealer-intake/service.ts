import { workflowAudit } from "../notifications/server/routing";
import "server-only";
import { database } from "@/lib/server/database";
import { transaction } from "../auth/server/repository";
import { initialStatus } from "../complaints/schemas";
import { complaintReference } from "../complaints/reference";
import { localDay } from "../plant-receipts/service";
import { digest } from "./credential";
import { submission } from "./schema";

// Bound cardinality even when callers supply arbitrary codes. Never trust forwarded IP headers.
export async function allowance(bucket: string, limit: number) {
  const [row] = await database().$queryRaw<
    { attempts: number }[]
  >`INSERT INTO intake_limit(bucket,window_start,attempts) VALUES(${bucket},date_trunc('minute',now()),1)
 ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN intake_limit.window_start<excluded.window_start THEN 1 ELSE intake_limit.attempts+1 END,window_start=excluded.window_start
 WHERE intake_limit.window_start<excluded.window_start OR intake_limit.attempts<${limit}
 RETURNING attempts`;
  return !!row;
}
export async function register(input: unknown) {
  const data = submission.parse(input);
  const {
    requestId,
    credential,
    name,
    model,
    serial,
    state,
    website,
    ...report
  } = data;
  if (
    website ||
    !(await allowance("dealer-" + digest(credential).slice(0, 4), 12))
  )
    throw Error("Unavailable");
  const hash = digest(JSON.stringify(data));
  const qr = credential.startsWith("qr:");
  return transaction(async (tx) => {
    const dealer = await tx.dealer.findFirstOrThrow({
      where: {
        active: true,
        publicEnabled: true,
        plant: { active: true },
        ...(qr
          ? {
              tokens: {
                some: { digest: digest(credential.slice(3)), revokedAt: null },
              },
            }
          : { code: credential }),
      },
      select: { id: true, code: true, plantId: true },
    });
    const ack = { reference: true, registeredAt: true };
    const existing = await tx.complaint.findUnique({
      where: { requestId },
      select: { ...ack, submissionHash: true, dealerId: true },
    });
    if (existing) {
      if (existing.submissionHash !== hash || existing.dealerId !== dealer.id)
        throw Error("Unavailable");
      return {
        reference: existing.reference,
        registeredAt: existing.registeredAt,
      };
    }
    const [{ now }] = await tx.$queryRaw<
      { now: Date }[]
    >`SELECT clock_timestamp() AS now`;
    const today = localDay(now);
    if (report.purchaseDate > today) throw Error("Invalid date");
    const status = initialStatus();
    const details = {
      ...report,
      issue: Array.from(report.description).slice(0, 80).join(""),
    };
    const row = await tx.complaint.create({
      data: {
        requestId,
        submissionHash: hash,
        reference: complaintReference(),
        source: "Dealer",
        status,
        plantId: dealer.plantId,
        dealerId: dealer.id,
        dealerCode: dealer.code,
        customerName: name,
        reportedModel: model,
        reportedSerial: serial || null,
        identification: "Pending model",
        complaintDate: new Date(today),
        details,
        original: {
          ...details,
          state,
          name,
          model,
          serial,
          method: qr ? "QR" : "Dealer code",
        },
      },
      select: { id: true, ...ack },
    });
    await tx.complaintStatusEvent.create({
      data: { complaintId: row.id, status },
    });
    await workflowAudit(tx, {
      data: {
        complaintId: row.id,
        plantId: dealer.plantId,
        dealerId: dealer.id,
        action: "dealer.submit",
      },
    });
    return { reference: row.reference, registeredAt: row.registeredAt };
  });
}
