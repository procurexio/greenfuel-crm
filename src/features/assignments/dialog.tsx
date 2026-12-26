"use client";
import { useRef, useState } from "react";
import type { Listing } from "../complaints/repository";
import { AdminForm } from "../admin/components/form";
import { save } from "@/app/complaints/actions";
export function AssignDialog({
  id,
  version,
  choices,
  transfer,
}: {
  id: string;
  version: number;
  choices: NonNullable<Listing["panel"]>["choices"];
  transfer: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [selected, choose] = useState("");
  const engineer = choices.find((c) => c.id === selected);
  const title = transfer ? "Reassign Engineer" : "Assign Engineer";
  if (!choices.length)
    return (
      <p>
        No eligible {transfer ? "replacement " : ""}engineers at this plant.
      </p>
    );
  return (
    <>
      <button
        type="button"
        className="primary justify-self-start"
        onClick={() => dialog.current?.showModal()}
      >
        {title}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="assign-title"
        className="m-auto w-[min(92vw,28rem)] rounded-xl p-6 backdrop:bg-black/50"
      >
        <h3 id="assign-title" className="mb-4 text-lg font-semibold">
          {title}
        </h3>
        <AdminForm action={save} label="Confirm assignment">
          <input type="hidden" name="action" value="assign" />
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="version" value={version} />
          <label>
            Field Engineer
            <select
              required
              name="engineerId"
              value={selected}
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Select engineer</option>
              {choices.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.open} open here
                </option>
              ))}
            </select>
          </label>
          {engineer && !engineer.available && (
            <p role="alert" className="text-amber-900">
              No valid email. Assignment will proceed without delivery. Correct
              the address in Employees and retry.
            </p>
          )}
          <label>
            {transfer ? "Reassignment reason" : "Remarks (optional)"}
            <textarea
              className="rounded-lg border p-2"
              name="reason"
              required={transfer}
              maxLength={1000}
            />
          </label>
          {engineer && (
            <p>
              Assign this complaint to {engineer.name}?{" "}
              {transfer && "The previous engineer will lose access."}
            </p>
          )}
        </AdminForm>
        <button
          className="secondary mt-3"
          type="button"
          onClick={() => dialog.current?.close()}
        >
          Cancel
        </button>
      </dialog>
    </>
  );
}
