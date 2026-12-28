type Option = { id: string; name: string; code: string };
type Values = {
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  postalCode: string | null;
  stateId: string | null;
};
// The same questions for a customer and a dealer, new or existing.
export function Reach({ r }: { r?: Values | null }) {
  return (
    <>
      <label>
        Primary phone
        <input
          type="tel"
          name="phone"
          maxLength={32}
          autoComplete="off"
          defaultValue={r?.phone ?? ""}
        />
      </label>
      <label>
        Email
        <input
          type="email"
          name="email"
          maxLength={254}
          autoComplete="off"
          defaultValue={r?.email ?? ""}
        />
      </label>
    </>
  );
}
export function Address({
  r,
  states,
}: {
  r?: Values | null;
  states: Option[];
}) {
  return (
    <>
      <label className="sm:col-span-2">
        Address
        <input
          name="address"
          maxLength={500}
          autoComplete="off"
          defaultValue={r?.address ?? ""}
        />
      </label>
      <label>
        City
        <input
          name="city"
          maxLength={100}
          autoComplete="off"
          defaultValue={r?.city ?? ""}
        />
      </label>
      <label>
        Postal code
        <input
          name="postalCode"
          inputMode="numeric"
          maxLength={20}
          autoComplete="off"
          defaultValue={r?.postalCode ?? ""}
        />
      </label>
      <label>
        State
        <select name="stateId" defaultValue={r?.stateId ?? ""}>
          <option value="">Unspecified</option>
          {states.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
export function Shared({ what }: { what: "customer" | "dealer" }) {
  return (
    <label>
      <input
        type="checkbox"
        name="confirmed"
        value="yes"
        data-legend="Shared contact"
        data-title={"Checked: this is a separate " + what}
      />
      I checked: another {what} may use the same phone or email, and this is a
      separate one
    </label>
  );
}
