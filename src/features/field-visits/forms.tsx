"use client";
import { Scan } from "@/components/ui/scan";
import { useState } from "react";
import { AdminForm } from "../admin/components/form";
import { submitVisit } from "@/app/my-complaints/actions";
import { Choice } from "@/components/ui/choice";
import { Wizard } from "@/components/ui/wizard";
import { Notice } from "@/components/ui/panel";
type Context = { id: string; assignmentId: string; version: number };
function Note({
  name,
  label,
  hint,
  required = false,
  value,
}: {
  name: string;
  label: string;
  hint?: string;
  required?: boolean;
  value?: string;
}) {
  return (
    <label>
      {label}
      {hint && <span className="hint">{hint}</span>}
      <textarea
        name={name}
        required={required}
        maxLength={2000}
        defaultValue={value}
        rows={3}
      />
    </label>
  );
}
export function Schedule({
  context,
  date,
  time,
  today,
  reschedule,
}: {
  context: Context;
  date?: string;
  time?: string | null;
  today?: string;
  reschedule: boolean;
}) {
  return (
    <AdminForm
      action={submitVisit}
      label={reschedule ? "Save new date" : "Save visit date"}
    >
      {Object.entries({
        ...context,
        kind: reschedule ? "reschedule" : "schedule",
      }).map(([name, value]) => (
        <input type="hidden" key={name} name={name} value={value} />
      ))}
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          Visit date
          <input
            type="date"
            name="plannedDate"
            defaultValue={date ?? today}
            required
          />
        </label>
        <label>
          Time, if agreed
          <input type="time" name="plannedTime" defaultValue={time ?? ""} />
        </label>
      </div>
      {reschedule && (
        <Note name="reason" label="Why is the date changing?" required />
      )}
    </AdminForm>
  );
}
type Outcome = "RESOLVED_SITE" | "FOLLOW_UP" | "RTP_RECOMMENDED";
export function Report({
  context,
  issue,
  today,
  expected,
  inspectionOnly = false,
}: {
  context: Context;
  issue: string;
  today: string;
  // The serial number on our record, shown so a mismatch is noticed on site.
  expected?: string | null;
  inspectionOnly?: boolean;
}) {
  const [available, setAvailable] = useState<"yes" | "no" | "">("");
  const [inspected, setInspected] = useState<"yes" | "no" | "">(
    inspectionOnly ? "yes" : "",
  );
  const [outcome, setOutcome] = useState<Outcome | "">(
    inspectionOnly ? "FOLLOW_UP" : "",
  );
  const [serial, setSerial] = useState("");
  const tomorrow = new Date(Date.parse(today) + 86_400_000)
    .toISOString()
    .slice(0, 10);
  const seen = available === "yes" && inspected === "yes";
  const differs = !!expected && !!serial.trim() && serial.trim() !== expected;
  const steps = [
    {
      title: "Did you meet the customer?",
      content: (
        <>
          <label>
            Date of visit
            <input
              type="date"
              name="actualDate"
              defaultValue={today}
              max={today}
              required
            />
          </label>
          <Choice
            name="available"
            legend="Customer"
            value={available}
            onChange={setAvailable}
            options={[
              { value: "yes", title: "Yes, customer was there" },
              {
                value: "no",
                title: "No, customer was not available",
                help: "The case stays open and you can book another visit.",
              },
            ]}
          />
        </>
      ),
    },
    ...(available === "yes"
      ? [
          {
            title: "What did you find?",
            content: (
              <>
                {inspectionOnly ? (
                  <Notice tone="info">
                    Read the serial number only on this visit. The Plant Admin
                    confirms the product before any repair starts.
                  </Notice>
                ) : (
                  <Choice
                    name="inspected"
                    legend="Could you inspect the product?"
                    value={inspected}
                    onChange={(v) => {
                      setInspected(v);
                      if (v === "no" && outcome === "RESOLVED_SITE")
                        setOutcome("");
                    }}
                    options={[
                      { value: "yes", title: "Yes, I inspected it" },
                      { value: "no", title: "No, I could not" },
                    ]}
                  />
                )}
                {seen && (
                  <>
                    <label>
                      Serial number on the product
                      <span className="hint">
                        {expected
                          ? "Our record says " +
                            expected +
                            ". Type what you see, exactly."
                          : "Type it exactly as printed."}
                        {!inspectionOnly &&
                          " Leave blank only if you cannot read it."}
                      </span>
                      <input
                        name="observedSerial"
                        required={inspectionOnly}
                        maxLength={256}
                        autoCapitalize="none"
                        autoComplete="off"
                        spellCheck={false}
                        value={serial}
                        onChange={(e) => setSerial(e.target.value)}
                      />
                      <Scan />
                    </label>
                    {differs && (
                      <Notice>
                        This is different from our record. Check for a typing
                        mistake. If the product really shows this number, keep
                        it and the Plant Admin will review it.
                      </Notice>
                    )}
                    <Note
                      name="condition"
                      label="Condition of the product"
                      hint="For example: working, damaged cable, burnt smell."
                      required
                    />
                    <Note
                      name="problem"
                      label="Problem the customer reported"
                      value={issue}
                      required
                    />
                    <Note
                      name="findings"
                      label="What is actually wrong"
                      required
                    />
                  </>
                )}
              </>
            ),
          },
          ...(inspectionOnly
            ? [
                {
                  title: "When will you return?",
                  content: (
                    <>
                      <Note
                        name="reason"
                        label="Why another visit is needed"
                        value="Serial number needs confirmation before repair"
                        required
                      />
                      <label>
                        Next visit date
                        <input
                          required
                          name="followUp"
                          type="date"
                          min={tomorrow}
                        />
                      </label>
                    </>
                  ),
                },
              ]
            : [
                {
                  title: "What is the result?",
                  content: (
                    <>
                      <Choice<Outcome>
                        name="outcome"
                        legend="Result"
                        value={outcome}
                        onChange={setOutcome}
                        options={[
                          ...(seen
                            ? [
                                {
                                  value: "RESOLVED_SITE" as const,
                                  title: "Fixed on site",
                                  help: "The product works. The Plant Admin reviews and closes the case.",
                                },
                              ]
                            : []),
                          {
                            value: "FOLLOW_UP",
                            title: "Needs another visit",
                            help: "For example, you need a part or more time.",
                          },
                          {
                            value: "RTP_RECOMMENDED",
                            title: "Must be repaired at the plant",
                            help: "Your request goes straight to the Plant Admin for approval.",
                          },
                        ]}
                      />
                      {seen && outcome && (
                        <Note
                          name="repair"
                          label={
                            outcome === "RESOLVED_SITE"
                              ? "What did you repair or change?"
                              : "Work already done, if any"
                          }
                          hint="Include any parts you added or replaced."
                          required={outcome === "RESOLVED_SITE"}
                        />
                      )}
                      {seen && outcome === "RESOLVED_SITE" && (
                        <Note
                          name="resolution"
                          label="How does it work now?"
                          required
                        />
                      )}
                      {(outcome === "FOLLOW_UP" ||
                        outcome === "RTP_RECOMMENDED") && (
                        <Note
                          required
                          name="reason"
                          label={
                            outcome === "FOLLOW_UP"
                              ? "Why another visit is needed"
                              : "Why it must be repaired at the plant"
                          }
                        />
                      )}
                      {outcome === "FOLLOW_UP" && (
                        <label>
                          Next visit date
                          <input
                            required
                            name="followUp"
                            type="date"
                            min={tomorrow}
                          />
                        </label>
                      )}
                    </>
                  ),
                },
              ]),
        ]
      : []),
  ];
  const explain = !seen || !serial.trim();

  return (
    <Wizard
      action={submitVisit}
      submit="Save visit"
      steps={steps}
      hidden={{
        ...context,
        kind: "report",
        ...(available === "no" && {
          inspected: "no",
          outcome: "CUSTOMER_UNAVAILABLE",
        }),
        ...(inspectionOnly &&
          available !== "no" && { inspected: "yes", outcome: "FOLLOW_UP" }),
      }}
      final={
        <>
          <Note
            name="remarks"
            label={
              available === "no"
                ? "What happened?"
                : !seen
                  ? "Why could you not inspect the product?"
                  : explain
                    ? "Why is there no serial number?"
                    : "Anything else to add?"
            }
            hint={
              available === "no"
                ? "For example: door locked, phone not answered."
                : undefined
            }
            required={explain}
          />
          <p className="hint">You cannot change a visit after you save it.</p>
        </>
      }
    />
  );
}
