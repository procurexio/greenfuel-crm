import { saveUnit } from "@/app/administration/units/actions";
import { Scan } from "@/components/ui/scan";
import { Wizard } from "@/components/ui/wizard";
type Option = { id: string; code: string; name: string };
const grid = "grid gap-4 sm:grid-cols-2";
export function NewUnit({
  plants,
  models,
}: {
  plants: Option[];
  models: Option[];
}) {
  if (!models.length)
    return (
      <p className="pb-6">
        No active models. Contact IT to add the model first.
      </p>
    );
  return (
    <Wizard
      action={saveUnit}
      submit="Register unit"
      hidden={{ kind: "register" }}
      steps={[
        {
          title: "Which product is it?",
          content: (
            <>
              <label>
                Verified serial number
                <input
                  required
                  name="serialDisplay"
                  maxLength={128}
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                />
                <Scan />
                <span className="hint">
                  Exactly as printed, with capital letters and leading zeros. It
                  cannot change later.
                </span>
              </label>
              <div className={grid}>
                <label>
                  Product model
                  <select required name="modelId" defaultValue="">
                    <option value="">Choose model</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.code})
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Registering plant
                  <select
                    required
                    name="plantId"
                    defaultValue={plants.length === 1 ? plants[0].id : ""}
                  >
                    <option value="">Choose plant</option>
                    {plants.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.code})
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </>
          ),
        },
        {
          title: "Who bought it?",
          content: (
            <>
              <p className="hint">Leave empty what you do not know.</p>
              <div className={grid}>
                <label>
                  Customer reference
                  <input name="customerCode" maxLength={64} placeholder="C-" />
                </label>
                <label>
                  Dealer code
                  <input name="dealerCode" maxLength={64} />
                </label>
                <label>
                  SAP invoice reference
                  <input name="invoiceRef" maxLength={128} />
                </label>
                <label>
                  Purchase date
                  <input name="purchaseDate" type="date" />
                </label>
              </div>
              <label>
                Remarks
                <textarea name="remarks" rows={3} maxLength={1000} />
              </label>
            </>
          ),
        },
      ]}
    />
  );
}
