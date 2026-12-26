"use client";
import { useRef } from "react";
import { AdminForm } from "../admin/components/form";
import { saveRtp } from "@/app/complaints/rtp/actions";
export function Decision({
  context,
  reject = false,
}: {
  context: {
    id: string;
    requestId: string;
    assignmentId: string;
    version: number;
  };
  reject?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const title = reject ? "Reject RTP" : "Approve RTP";
  return (
    <>
      <button
        className={reject ? "secondary" : "primary"}
        type="button"
        onClick={() => ref.current?.showModal()}
      >
        {title}
      </button>
      <dialog
        ref={ref}
        aria-label={title}
        className="m-auto w-[min(92vw,28rem)] rounded-xl p-5 backdrop:bg-black/50"
      >
        <h3 className="mb-4 font-semibold">{title}?</h3>
        <AdminForm
          action={saveRtp}
          label={"Confirm " + (reject ? "rejection" : "approval")}
        >
          {Object.entries({
            ...context,
            action: reject ? "reject" : "approve",
          }).map(([name, value]) => (
            <input key={name} type="hidden" name={name} value={value} />
          ))}
          <p>
            {reject
              ? "The engineer must arrange a further visit."
              : "Approval authorizes return only. Receipt and serial verification are separate."}
          </p>
          <label>
            {reject ? "Rejection reason" : "Approval remarks (optional)"}
            <textarea
              required={reject}
              maxLength={2000}
              name="notes"
              className="rounded-lg border p-3 text-base"
            />
          </label>
          <label>
            <input type="checkbox" name="reviewed" required value="yes" />I
            reviewed the visit, serial evidence and referral reason.
          </label>
        </AdminForm>
        <button
          className="secondary mt-3"
          type="button"
          onClick={() => ref.current?.close()}
        >
          Cancel
        </button>
      </dialog>
    </>
  );
}
