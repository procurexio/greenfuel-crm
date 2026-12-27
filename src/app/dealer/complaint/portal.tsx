"use client";
import { useEffect, useRef, useState } from "react";
import { submission } from "@/features/dealer-intake/schema";
function Field({
  name,
  label,
  max = 100,
  optional = false,
  type = "text",
  wide = false,
}: {
  name: string;
  label: string;
  max?: number;
  optional?: boolean;
  type?: string;
  wide?: boolean;
}) {
  const props = {
    name,
    maxLength: max,
    required: !optional,
    className:
      "mt-1 block min-h-11 w-full rounded-lg border bg-background px-3 py-2",
  };
  return (
    <label className={wide ? "sm:col-span-2" : ""}>
      {label}
      {!optional && " *"}
      {type === "textarea" ? (
        <textarea rows={3} {...props} />
      ) : (
        <input type={type} {...props} />
      )}
    </label>
  );
}
export function Portal() {
  const [qr, setQr] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [ack, setAck] = useState<{ reference: string; registeredAt: string }>();
  const request = useRef(""),
    busy = useRef(false);
  useEffect(() => {
    const hash = location.hash.slice(1);
    if (hash) {
      history.replaceState(null, "", location.pathname);
      if (/^[\w-]{43}$/.test(hash)) queueMicrotask(() => setQr(hash));
    }
  }, []);
  if (ack)
    return (
      <section className="rounded-2xl border bg-background p-6" role="status">
        <h2 className="text-xl font-semibold">
          Complaint submitted successfully
        </h2>
        <p className="my-4">Keep this reference for your records.</p>
        <strong className="break-all">{ack.reference}</strong>
        <p>Registered {new Date(ack.registeredAt).toLocaleString()}</p>
        <button
          className="secondary mt-4"
          onClick={() =>
            navigator.clipboard
              ?.writeText(ack.reference)
              .catch(() => setError("Select the reference to copy it."))
          }
        >
          Copy reference
        </button>
        {error}
      </section>
    );
  return (
    <form
      method="post"
      action="/dealer/complaint/submit"
      className="grid gap-6 rounded-2xl border bg-background p-5 text-sm shadow-sm sm:p-8"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy.current) return;
        const input = Object.fromEntries(new FormData(e.currentTarget));
        request.current ||= crypto.randomUUID();
        const parsed = submission.safeParse({
          ...input,
          credential: qr ? "qr:" + qr : input.credential,
          requestId: request.current,
        });
        if (!parsed.success) {
          setError(
            "Check " +
              parsed.error.issues
                .map((i) =>
                  i.path[0] === "credential" ? "dealer code" : i.path[0],
                )
                .join(", "),
          );
          return;
        }
        busy.current = true;
        setPending(true);
        setError("");
        try {
          const response = await fetch("/dealer/complaint/submit", {
            method: "POST",
            credentials: "omit",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(parsed.data),
          });
          if (!response.ok) throw Error();
          setAck(await response.json());
        } catch {
          setError(
            "Submission unavailable. Check your dealer code or QR link and details, then try again later.",
          );
        } finally {
          busy.current = false;
          setPending(false);
        }
      }}
    >
      {qr ? (
        <p>
          Dealer QR supplied ·{" "}
          <button
            type="button"
            className="text-primary underline"
            onClick={() => setQr("")}
          >
            Use dealer code
          </button>
        </p>
      ) : (
        <Field name="credential" label="Dealer code" max={64} />
      )}
      <input hidden name="website" autoComplete="off" defaultValue="" />
      <fieldset className="grid min-w-0 gap-4 border-t pt-4 sm:grid-cols-2">
        <legend className="pr-3 text-lg font-semibold">Customer</legend>
        <Field name="name" label="Customer name" max={150} wide />
        <Field name="phone" label="Mobile number" type="tel" max={32} />
        <Field
          name="alternate"
          label="Alternate mobile"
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
          label="Service address"
          max={500}
          type="textarea"
          wide
        />
        <Field name="city" label="City" />
        <Field name="state" label="State" />
        <Field name="postalCode" label="PIN code" max={6} />
      </fieldset>
      <fieldset className="grid min-w-0 gap-4 border-t pt-4 sm:grid-cols-2">
        <legend className="pr-3 text-lg font-semibold">
          Product · if available
        </legend>
        <Field name="model" label="Model or product name" max={180} optional />
        <Field name="serial" label="Serial number" max={128} optional />
        <Field name="purchaseDate" label="Purchase date" type="date" optional />
        <Field name="invoiceRef" label="Invoice reference" max={128} optional />
      </fieldset>
      <Field
        name="description"
        label="Complaint description"
        type="textarea"
        max={3000}
      />
      <Field
        name="remarks"
        label="Additional remarks"
        type="textarea"
        max={1000}
        optional
      />
      {error && (
        <p role="alert" className="text-red-800">
          {error}
        </p>
      )}
      <button className="primary min-h-12" disabled={pending}>
        {pending ? "Submitting…" : "Submit complaint"}
      </button>
    </form>
  );
}
