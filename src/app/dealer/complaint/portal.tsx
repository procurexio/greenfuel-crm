"use client";
import { useEffect, useRef, useState } from "react";
import { submission } from "@/features/dealer-intake/schema";
import { Scan } from "@/components/ui/scan";
import { Wizard } from "@/components/ui/wizard";
const names: Record<string, string> = {
  credential: "dealer code",
  phone: "mobile number",
  alternate: "other mobile number",
  postalCode: "PIN code",
  serial: "serial number",
  purchaseDate: "purchase date",
};
function Field({
  name,
  label,
  max = 100,
  optional = false,
  type = "text",
  wide = false,
  hint,
  scan = false,
}: {
  name: string;
  label: string;
  max?: number;
  optional?: boolean;
  type?: string;
  wide?: boolean;
  hint?: string;
  scan?: boolean;
}) {
  const props = { name, maxLength: max, required: !optional };
  return (
    <label className={wide ? "sm:col-span-2" : ""}>
      {label + (optional ? " (optional)" : "")}
      {hint && <span className="hint">{hint}</span>}
      {type === "textarea" ? (
        <textarea rows={3} {...props} />
      ) : (
        <input type={type} {...props} />
      )}
      {scan && <Scan />}
    </label>
  );
}
const grid = "grid gap-4 sm:grid-cols-2";
export function Portal() {
  const [qr, setQr] = useState(""),
    [copied, setCopied] = useState(""),
    [ack, setAck] = useState<{
      reference: string;
      registeredAt: string;
      tracking: string | null;
    }>();
  const request = useRef("");
  useEffect(() => {
    const hash = location.hash.slice(1);
    if (hash) {
      history.replaceState(null, "", location.pathname);
      if (/^[\w-]{43}$/.test(hash)) queueMicrotask(() => setQr(hash));
    }
  }, []);
  async function send(form: FormData) {
    // One request ID for every retry, so a slow network never registers the case twice.
    request.current ||= crypto.randomUUID();
    const input = Object.fromEntries(form);
    const parsed = submission.safeParse({
      ...input,
      credential: qr ? "qr:" + qr : input.credential,
      requestId: request.current,
    });
    if (!parsed.success)
      return (
        "Go back and check: " +
        [
          ...new Set(
            parsed.error.issues.map(
              (i) => names[String(i.path[0])] ?? String(i.path[0]),
            ),
          ),
        ].join(", ") +
        "."
      );
    try {
      const response = await fetch("/dealer/complaint/submit", {
        method: "POST",
        credentials: "omit",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      if (!response.ok) throw Error();
      setAck(await response.json());
      return "";
    } catch {
      return "The complaint was not sent. Check your dealer code or QR link, then try again in a minute.";
    }
  }
  if (ack)
    return (
      <section
        className="grid justify-items-start gap-4 rounded-2xl border bg-card p-6 sm:p-8"
        role="status"
      >
        <h2 className="text-2xl font-semibold">Complaint registered</h2>
        <p>
          Keep this reference number. GreenFuel will contact the customer to
          arrange service.
        </p>
        <strong className="rounded-xl bg-tint px-4 py-3 text-xl break-all">
          {ack.reference}
        </strong>
        {ack.tracking && (
          <p>
            Follow this complaint at any time, or pass the link to the customer:{" "}
            <a
              className="font-semibold break-all text-primary underline"
              href={ack.tracking}
              target="_blank"
              rel="noreferrer"
            >
              tracking page
            </a>
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {ack.tracking && (
            <button
              className="primary"
              onClick={() =>
                navigator.clipboard
                  ?.writeText(location.origin + ack.tracking)
                  .then(() => setCopied("Link copied"))
                  .catch(() => setCopied("Open the tracking page to copy it."))
              }
            >
              Copy tracking link
            </button>
          )}
          <button
            className="secondary"
            onClick={() =>
              navigator.clipboard
                ?.writeText(ack.reference)
                .then(() => setCopied("Copied"))
                .catch(() => setCopied("Select the number to copy it."))
            }
          >
            Copy reference
          </button>
          <button
            className="secondary"
            onClick={() => {
              request.current = "";
              setCopied("");
              setAck(undefined);
            }}
          >
            Register another
          </button>
        </div>
        {copied && <p className="hint">{copied}</p>}
      </section>
    );
  return (
    <div className="rounded-2xl border bg-card p-5 sm:p-8">
      <Wizard
        action={send}
        submit="Send complaint"
        steps={[
          {
            title: "Who is the customer?",
            content: (
              <>
                {qr ? (
                  <p className="rounded-xl bg-tint p-3 text-sm">
                    Your dealer QR code is recognised.{" "}
                    <button
                      type="button"
                      className="font-semibold text-primary underline"
                      onClick={() => setQr("")}
                    >
                      Use a dealer code
                    </button>
                  </p>
                ) : (
                  <Field name="credential" label="Your dealer code" max={64} />
                )}
                <input
                  hidden
                  name="website"
                  autoComplete="off"
                  defaultValue=""
                />
                <div className={grid}>
                  <Field name="name" label="Customer name" max={150} wide />
                  <Field
                    name="phone"
                    label="Customer mobile number"
                    type="tel"
                    max={32}
                  />
                  <Field
                    name="alternate"
                    label="Another number"
                    type="tel"
                    max={32}
                    optional
                  />
                  <Field
                    name="email"
                    type="email"
                    label="Email"
                    max={254}
                    optional
                    wide
                  />
                  <Field
                    name="address"
                    label="Address for the service visit"
                    max={500}
                    type="textarea"
                    wide
                  />
                  <Field name="city" label="City" />
                  <Field name="state" label="State" />
                  <Field name="postalCode" label="PIN code" max={6} />
                </div>
              </>
            ),
          },
          {
            title: "Which product?",
            content: (
              <>
                <p className="hint">
                  Fill in what you know. You can continue without a serial
                  number.
                </p>
                <div className={grid}>
                  <Field
                    name="serial"
                    label="Serial number"
                    max={128}
                    optional
                    hint="Printed on the product label."
                    scan
                    wide
                  />
                  <Field name="model" label="Model" max={180} optional wide />
                  <Field
                    name="purchaseDate"
                    label="Purchase date"
                    type="date"
                    optional
                  />
                  <Field
                    name="invoiceRef"
                    label="Invoice number"
                    max={128}
                    optional
                  />
                </div>
              </>
            ),
          },
          {
            title: "What is the problem?",
            content: (
              <>
                <Field
                  name="description"
                  label="Describe the problem"
                  type="textarea"
                  max={3000}
                />
                <Field
                  name="remarks"
                  label="Anything else we should know"
                  type="textarea"
                  max={1000}
                  optional
                />
              </>
            ),
          },
        ]}
      />
    </div>
  );
}
