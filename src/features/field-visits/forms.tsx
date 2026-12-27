"use client";
import { useState } from "react";
import { AdminForm } from "../admin/components/form";
import { submitVisit } from "@/app/my-complaints/actions";
import { labels } from "./schemas";
type Context = { id: string; assignmentId: string; version: number };
function Hidden({ context }: { context: Context }) {
  return (
    <>
      {Object.entries(context).map(([name, value]) => (
        <input type="hidden" key={name} name={name} value={value} />
      ))}
    </>
  );
}
function Note({
  name,
  label,
  required = false,
}: {
  name: string;
  label: string;
  required?: boolean;
}) {
  return (
    <label>
      {label}
      {required ? " *" : ""}
      <textarea
        name={name}
        required={required}
        maxLength={2000}
        rows={3}
        className="w-full rounded-lg border bg-white p-3 text-base font-normal"
      />
    </label>
  );
}
export function Schedule({
  context,
  date,
  time,
  reschedule,
}: {
  context: Context;
  date?: string;
  time?: string | null;
  reschedule: boolean;
}) {
  const title = reschedule ? "Reschedule visit" : "Schedule visit";
  return (
    <details className="rounded-lg border p-3">
      <summary className="cursor-pointer py-3 font-semibold text-primary">
        {title}
      </summary>
      <AdminForm action={submitVisit} label={title}>
        <Hidden context={context} />
        <input
          type="hidden"
          name="kind"
          value={reschedule ? "reschedule" : "schedule"}
        />
        <label>
          Scheduled date
          <input type="date" name="plannedDate" defaultValue={date} required />
        </label>
        <label>
          Local time (optional)
          <input type="time" name="plannedTime" defaultValue={time ?? ""} />
        </label>
        {reschedule && (
          <Note name="reason" label="Reason for rescheduling" required />
        )}
      </AdminForm>
    </details>
  );
}
export function Report({
  context,
  scheduled,
  issue,
  inspectionOnly = false,
}: {
  context: Context;
  scheduled: string;
  issue: string;
  inspectionOnly?: boolean;
}) {
  const [available, setAvailable] = useState("");
  const [inspection, setInspection] = useState("");
  const [outcome, setOutcome] = useState("");
  const absent = available === "no";
  const inspected = inspection === "yes";
  return (
    <details className="rounded-lg border p-3">
      <summary className="cursor-pointer py-3 font-semibold text-primary">
        Record visit
      </summary>
      <AdminForm
        action={submitVisit}
        label="Save visit report"
        confirm="Save this visit permanently? Check dates, serial and outcome."
      >
        <Hidden context={context} />
        <input type="hidden" name="kind" value="report" />
        <p>Scheduled for {scheduled}</p>
        <label>
          Actual visit date
          <input type="date" name="actualDate" required />
        </label>
        <label>
          Customer available?
          <select
            name="available"
            required
            value={available}
            onChange={(e) => {
              setAvailable(e.target.value);
              setInspection("");
              setOutcome("");
            }}
          >
            <option value="">Select availability</option>
            <option value="yes">Yes</option>
            <option value="no">No · Customer Not Available</option>
          </select>
        </label>
        {absent ? (
          <>
            <input type="hidden" name="inspected" value="no" />
            <input type="hidden" name="outcome" value="CUSTOMER_UNAVAILABLE" />
            <p>Customer Not Available · The complaint stays open.</p>
          </>
        ) : (
          available === "yes" && (
            <>
              <label>
                Product inspected?
                <select
                  required
                  name="inspected"
                  value={inspection}
                  onChange={(e) => {
                    setInspection(e.target.value);
                    setOutcome("");
                  }}
                >
                  <option value="">Select inspection</option>
                  <option value="yes">Yes</option>
                  {!inspectionOnly && <option value="no">No</option>}
                </select>
              </label>
              {inspected && (
                <>
                  <label>
                    Observed serial number
                    <input
                      name="observedSerial"
                      required={inspectionOnly}
                      maxLength={256}
                      autoCapitalize="none"
                      spellCheck={false}
                    />
                  </label>
                  {!inspectionOnly && (
                    <p>Leave blank if unavailable and explain in remarks.</p>
                  )}
                  <Note name="condition" label="Product condition" required />
                  <label>
                    Reported problem
                    <textarea
                      name="problem"
                      defaultValue={issue}
                      className="rounded-lg border p-3 text-base"
                      required
                      maxLength={2000}
                    />
                  </label>
                  <Note
                    name="findings"
                    label="Findings and actual fault"
                    required
                  />
                  {!inspectionOnly && (
                    <>
                      <Note
                        name="repair"
                        label="Repair work and changes made"
                        required={outcome === "RESOLVED_SITE"}
                      />
                      <Note
                        name="resolution"
                        label="Repair result and resolution"
                        required={outcome === "RESOLVED_SITE"}
                      />
                    </>
                  )}
                </>
              )}
              <label>
                Visit outcome
                <select
                  required
                  name="outcome"
                  value={outcome}
                  onChange={(e) => setOutcome(e.target.value)}
                >
                  <option value="">Select outcome</option>
                  {[
                    "FOLLOW_UP",
                    ...(inspectionOnly
                      ? []
                      : [
                          ...(inspected ? ["RESOLVED_SITE"] : []),
                          "RTP_RECOMMENDED",
                        ]),
                  ].map((o) => (
                    <option value={o} key={o}>
                      {labels[o]}
                    </option>
                  ))}
                </select>
              </label>
              {(outcome === "FOLLOW_UP" || outcome === "RTP_RECOMMENDED") && (
                <Note
                  required
                  name="reason"
                  label={
                    outcome === "FOLLOW_UP"
                      ? "Reason for further visit"
                      : "Why is plant repair required?"
                  }
                />
              )}
              {outcome === "FOLLOW_UP" && (
                <label>
                  Follow-up date
                  <input required name="followUp" type="date" />
                </label>
              )}
            </>
          )
        )}
        <Note
          name="remarks"
          label={
            absent
              ? "Attempt remarks"
              : "Additional remarks · mention parts added or replaced here only"
          }
          required={!inspected}
        />
      </AdminForm>
    </details>
  );
}
