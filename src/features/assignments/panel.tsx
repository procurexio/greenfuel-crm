"use client";
import { useState } from "react";
import { AdminForm } from "../admin/components/form";
import { save } from "@/app/complaints/actions";
import { Choice } from "@/components/ui/choice";
import { Notice } from "@/components/ui/panel";
import type { Listing } from "../complaints/repository";
type Panel = NonNullable<Listing["panel"]>;
export function AssignForm({
  id,
  version,
  choices,
  transfer,
}: {
  id: string;
  version: number;
  choices: Panel["choices"];
  transfer: boolean;
}) {
  const [selected, choose] = useState("");
  const engineer = choices.find((c) => c.id === selected);
  if (!choices.length)
    return (
      <Notice>
        There is no {transfer ? "other " : ""}active engineer at this plant. Add
        one under Employees.
      </Notice>
    );
  const load = (n: number) =>
    n === 0 ? "No open cases" : n === 1 ? "1 open case" : n + " open cases";
  return (
    <AdminForm
      action={save}
      label={transfer ? "Change engineer" : "Assign engineer"}
    >
      <input type="hidden" name="action" value="assign" />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
      {choices.length <= 6 ? (
        <Choice
          name="engineerId"
          legend={transfer ? "New engineer" : "Engineer"}
          value={selected}
          onChange={choose}
          options={choices.map((c) => ({
            value: c.id,
            title: c.name,
            help: load(c.open),
          }))}
        />
      ) : (
        <label>
          Engineer
          <select
            required
            name="engineerId"
            value={selected}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Select engineer</option>
            {choices.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}, {load(c.open).toLowerCase()}
              </option>
            ))}
          </select>
        </label>
      )}
      {engineer && !engineer.available && (
        <Notice>
          {engineer.name} has no email address, so no email will be sent. The
          case still appears in their work list.
        </Notice>
      )}
      <label>
        {transfer ? "Why are you changing the engineer?" : "Note (optional)"}
        <textarea name="reason" required={transfer} maxLength={1000} rows={2} />
      </label>
    </AdminForm>
  );
}
export function MailRetry({
  id,
  version,
  assignmentId,
}: {
  id: string;
  version: number;
  assignmentId: string;
}) {
  return (
    <AdminForm action={save} label="Send the email again" tone="secondary">
      <p className="hint">
        The assignment email was not sent. Check the engineer’s address under
        Employees first.
      </p>
      <input type="hidden" name="action" value="recover" />
      <input type="hidden" name="assignmentId" value={assignmentId} />
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="version" value={version} />
    </AdminForm>
  );
}
