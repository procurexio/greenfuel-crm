import { saveEmployee } from "@/app/administration/employees/actions";
import { Wizard } from "@/components/ui/wizard";
import { RoleFields, type Records } from "./access";
export function NewEmployee({
  plants,
  globalAccess,
}: Pick<Records, "plants" | "globalAccess">) {
  if (!plants.length)
    return <p className="pb-6">Add an active plant first, then employees.</p>;
  return (
    <Wizard
      action={saveEmployee}
      submit="Add employee and invite"
      hidden={{ kind: "create" }}
      steps={[
        {
          title: "Who is it?",
          content: (
            <div className="grid gap-4 sm:grid-cols-2">
              <label>
                Display name
                <input
                  name="displayName"
                  maxLength={150}
                  autoComplete="off"
                  required
                />
              </label>
              <label>
                Login ID
                <input
                  name="loginKey"
                  autoCapitalize="none"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={128}
                  pattern="[A-Za-z0-9][A-Za-z0-9._@\-]*"
                  title="Letters, numbers, dots, hyphens and underscores"
                  required
                />
                <span className="hint">For example ravi.kumar</span>
              </label>
              <label className="sm:col-span-2">
                Email address
                <input
                  type="email"
                  name="email"
                  maxLength={254}
                  autoComplete="off"
                />
                <span className="hint">
                  Their own address, not a shared one. The invitation goes
                  there, and it also works for signing in. Without one you get a
                  link to pass on.
                </span>
              </label>
            </div>
          ),
        },
        {
          title: "What do they do?",
          content: (
            <>
              <RoleFields globalAccess={globalAccess} plants={plants} />
              <p className="hint">
                Each employee has one role at one plant. You can change it
                later.
              </p>
            </>
          ),
        },
      ]}
    />
  );
}
