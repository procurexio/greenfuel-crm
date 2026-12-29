import "server-only";
import { z } from "zod";
import { roleNames } from "@/config/roles";
import { Missing } from "@/lib/server/api";
import { describe } from "../activity/schemas";
import { readContacts } from "../admin/contact-reader";
import { size } from "../admin/schemas";
import { directoryScope, permits } from "../auth/server/policy";
import { currentEmployee } from "../auth/server/service";
import { changeCustomer } from "../customers/service";
import { changeDealer } from "../dealers/service";
import { changeEmployee, employees } from "../employees/service";
import { changePlace, places } from "../geography/service";
import { accountState, progress } from "../onboarding/service";
import { awaitingFirstPassword, mailReasons } from "../passwords/schemas";
import { invite, sendPasswordLink } from "../passwords/service";
import { changePlant, plants } from "../plants/service";
import { changeUnit, units } from "../product-units/service";
import { changeModel, productModels } from "../products/service";
import type {
  Action,
  DirectoryKind,
  DirectoryList,
  DirectoryRecord,
  Field,
  Option,
  Section,
} from "./contract";
import {
  absolute,
  dateLabel,
  entries,
  facts,
  field,
  need,
  pick,
  stamp,
} from "./base";
import { kinds as customerKinds } from "./admin";
export const directoryKind = z.enum([
  "employees",
  "customers",
  "dealers",
  "units",
  "models",
  "plants",
  "zones",
  "states",
]) satisfies z.ZodType<DirectoryKind>;
type Query = Record<string, string>;
const statuses: Option[] = [
  { value: "active", label: "Active" },
  { value: "inactive", label: "Inactive" },
];
const status = { name: "status", label: "Status", options: statuses };
type Event = {
  id: string;
  action: string;
  occurredAt: Date;
  actor: { displayName: string } | null;
};
function log(events: Event[]): Section[] {
  return events.length
    ? [
        {
          key: "log",
          title: "Activity",
          events: events.slice(0, size).map((e) => ({
            key: e.id,
            at: e.occurredAt.toISOString(),
            title: describe(e.action),
            ...(e.actor && { by: e.actor.displayName }),
          })),
        },
      ]
    : [];
}
const command = (kind: DirectoryKind) => `directory/${kind}` as const;
function toggle(
  kind: DirectoryKind,
  id: string,
  active: boolean,
  what: string,
  name = "kind",
): Action {
  const next = active ? "deactivate" : "activate";
  return {
    key: next,
    title: (active ? "Deactivate " : "Activate ") + what,
    button: active ? "Deactivate" : "Activate",
    danger: active,
    command: command(kind),
    hidden: { [name]: next, id },
    fields: [],
  };
}
const roles = (global: boolean): Option[] =>
  entries(roleNames).filter(
    ({ value }) =>
      !["APPLICATION_ADMIN", "DEVELOPER"].includes(value) &&
      (global || value !== "PLANT_ADMIN"),
  );
type Contact = {
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  postalCode: string | null;
  stateId: string | null;
};
type Choice = { id: string; name: string; code: string };
const contactFields = (states: Choice[], r?: Contact): Field[] => [
  field("phone", "Phone", "phone", { maxLength: 32, value: r?.phone }),
  field("email", "Email", "email", { maxLength: 254, value: r?.email }),
  field("address", "Address", "multiline", {
    maxLength: 500,
    value: r?.address,
  }),
  field("city", "City", "text", { maxLength: 100, value: r?.city }),
  field("postalCode", "Postal code", "text", {
    maxLength: 20,
    value: r?.postalCode,
  }),
  field("stateId", "State", "select", {
    options: [{ value: "", label: "Unspecified" }, ...pick(states)],
    value: r?.stateId,
  }),
];
const shared = (what: string) =>
  field(
    "confirmed",
    "Another " + what + " shares this phone or email, and that is correct",
    "check",
  );
export async function directoryList(
  token: string,
  kind: DirectoryKind,
  query: Query,
): Promise<DirectoryList> {
  const { q, page } = query;
  const f = { q, page, status: query.status || undefined };
  const answer = (
    count: number,
    at: number,
    items: DirectoryList["items"],
    canAdd: boolean,
    filters: DirectoryList["filters"] = [status],
  ): DirectoryList => ({
    items,
    page: at,
    total: count,
    more: at * size < count,
    filters,
    canAdd,
  });
  const simple = (r: Choice & { active: boolean }) => ({
    id: r.id,
    title: r.name,
    subtitle: r.code,
    active: r.active,
  });
  switch (kind) {
    case "employees": {
      const d = await employees(token, {
        ...f,
        role: query.role,
        plantId: query.plantId,
      });
      return answer(
        d.count,
        d.filters.page,
        [...d.office, ...d.rows].map((m) => ({
          id: m.user.id,
          title: m.user.displayName,
          subtitle: [
            roleNames[m.role],
            m.user.loginKey,
            accountState(m.user),
          ].join(" · "),
          active: m.user.active,
          group: m.plant?.name ?? "Head office",
        })),
        true,
        [
          status,
          { name: "role", label: "Role", options: roles(d.globalAccess) },
          ...(d.places.length > 1
            ? [
                {
                  name: "plantId",
                  label: "Plant",
                  options: d.places.map((p) => ({
                    value: p.id,
                    label: p.name + " (" + p.people + ")",
                  })),
                },
              ]
            : []),
        ],
      );
    }
    case "customers":
    case "dealers": {
      const d = await readContacts(token, kind, f);
      return answer(d.count, d.filters.page, d.rows.map(simple), true);
    }
    case "units": {
      const d = await units(token, f);
      return answer(
        d.count,
        d.filters.page,
        d.rows.map((u) => ({
          id: u.id,
          title: u.serialCanonical,
          subtitle: u.model.name + ", " + u.plant.name,
          active: u.model.active,
        })),
        d.manage,
        [{ ...status, label: "Model status" }],
      );
    }
    case "models": {
      const d = await productModels(token, f);
      return answer(d.count, d.filters.page, d.rows.map(simple), d.manage);
    }
    case "plants": {
      const d = await plants(token, f);
      return answer(d.count, d.filters.page, d.rows.map(simple), true);
    }
    case "zones":
    case "states": {
      const d = await places(token, kind === "zones" ? "zone" : "state", f);
      return answer(d.count, d.filters.page, d.rows.map(simple), true);
    }
  }
}
export async function directoryNew(
  token: string,
  kind: DirectoryKind,
): Promise<Action> {
  const add = (
    title: string,
    hidden: Record<string, string>,
    fields: Field[],
  ) =>
    ({
      key: "create",
      title,
      button: title,
      command: command(kind),
      hidden,
      fields,
    }) satisfies Action;
  const one = (rows: Choice[]) => (rows.length === 1 ? rows[0].id : null);
  switch (kind) {
    case "employees": {
      const d = await employees(token, { new: "1" });
      return {
        ...add("Add employee and invite", { kind: "create" }, [
          field("displayName", "Name", "text", { ...need, maxLength: 150 }),
          field("loginKey", "Login ID", "text", {
            ...need,
            maxLength: 128,
            hint: "For example ravi.kumar",
          }),
          field("email", "Email", "email", {
            maxLength: 254,
            hint: "Their own address. The invitation goes there. Without one you get a link to pass on.",
          }),
          field("role", "Role", "select", {
            ...need,
            options: roles(d.globalAccess),
          }),
          field("plantId", "Plant", "select", {
            ...need,
            options: pick(d.plants),
            value: one(d.plants),
          }),
        ]),
      };
    }
    case "customers": {
      const d = await readContacts(token, kind, { new: "1" });
      return add("Add customer", { action: "save" }, [
        field("name", "Customer name", "text", { ...need, maxLength: 150 }),
        field("kind", "Type", "select", { ...need, options: customerKinds }),
        ...contactFields(d.states),
        field("plants", "Linked plants", "plants", {
          required: !d.globalAccess,
          options: pick(d.plants),
          value: one(d.plants),
        }),
        shared("customer"),
      ]);
    }
    case "dealers": {
      const d = await readContacts(token, kind, { new: "1" });
      return add("Add dealer", { action: "save" }, [
        field("name", "Dealer name", "text", { ...need, maxLength: 150 }),
        field("code", "Dealer code", "text", {
          ...need,
          maxLength: 64,
          hint: "Letters, numbers, hyphens. It cannot change later.",
        }),
        field("contact", "Contact person", "text", { maxLength: 150 }),
        field("plantId", "Routing plant", "select", {
          ...need,
          options: pick(d.plants),
          value: one(d.plants),
        }),
        ...contactFields(d.states),
        shared("dealer"),
      ]);
    }
    case "units": {
      const d = await units(token, { new: "1" });
      return add("Register product", { kind: "register" }, [
        field("serialDisplay", "Serial number", "serial", {
          ...need,
          hint: "Exactly as printed. It cannot change later.",
        }),
        field("modelId", "Product model", "select", {
          ...need,
          options: pick(d.models),
        }),
        field("plantId", "Plant", "select", {
          ...need,
          options: pick(d.plants),
          value: one(d.plants),
        }),
        field("customerCode", "Customer code (optional)", "text", {
          maxLength: 64,
        }),
        field("dealerCode", "Dealer code (optional)", "text", {
          maxLength: 64,
        }),
        ...unitFields(),
      ]);
    }
    case "models": {
      const d = await productModels(token, { new: "1" });
      if (!d.manage) throw new Missing();
      return add("Add product model", { kind: "create" }, [
        field("code", "Model code", "text", {
          ...need,
          maxLength: 64,
          hint: "It cannot change later.",
        }),
        field("name", "Name", "text", { ...need, maxLength: 150 }),
        field("description", "Description", "multiline", { maxLength: 1000 }),
      ]);
    }
    default:
      // Checks access before it answers.
      await directoryList(token, kind, {});
      return add("Add " + kind.slice(0, -1), { kind: "create" }, [
        field("code", "Code", "text", { ...need, maxLength: 64 }),
        field("name", "Name", "text", { ...need, maxLength: 150 }),
      ]);
  }
}
const unitFields = (u?: {
  invoiceRef: string | null;
  purchaseDate: Date | null;
  remarks: string | null;
}): Field[] => [
  field("invoiceRef", "SAP invoice number", "text", {
    maxLength: 128,
    value: u?.invoiceRef,
  }),
  field("purchaseDate", "Purchase date", "date", {
    value: u?.purchaseDate?.toISOString().slice(0, 10),
  }),
  field("remarks", "Remarks", "multiline", {
    maxLength: 1000,
    value: u?.remarks,
  }),
];
export async function directoryRecord(
  token: string,
  kind: DirectoryKind,
  id: string,
): Promise<DirectoryRecord> {
  const save = (
    title: string,
    hidden: Record<string, string>,
    fields: Field[],
  ): Action => ({
    key: "edit",
    title,
    button: "Save changes",
    command: command(kind),
    hidden: { ...hidden, id },
    fields,
  });
  switch (kind) {
    case "employees": {
      const {
        employee: e,
        globalAccess,
        plants,
      } = await employees(token, { id });
      if (!e) throw new Missing();
      const me = await currentEmployee(token);
      const office = e.memberships.some((m) => !m.plantId);
      const role = e.memberships.at(0);
      const waiting = awaitingFirstPassword(e.passwordLinks);
      const open = e.assignedJobs.length;
      const link = (
        key: string,
        title: string,
        help: string,
        button: string,
      ): Action => ({
        key,
        title,
        help,
        button,
        command: "employee-links",
        hidden: { id, action: key },
        fields: [],
      });
      const share =
        "Shows a link that works once. Send it only to this employee.";
      return {
        id,
        title: e.displayName,
        ...(e.active && !office && { progress: progress(e) }),
        subtitle: role
          ? roleNames[role.role] + (role.plant ? ", " + role.plant.name : "")
          : "No role",
        active: e.active,
        facts: facts({
          "Login ID": e.loginKey,
          Email: e.email ?? "None",
          Role: role && roleNames[role.role],
          Plant: role?.plant && role.plant.name + " (" + role.plant.code + ")",
          "Open complaints": open || null,
        }),
        notice: office
          ? "This account signs in with a code sent to its email. Its login ID, email, password and role are changed only on the server."
          : open
            ? "A Plant Admin must transfer the open complaints before this engineer changes role or leaves."
            : null,
        actions:
          office || me?.id === id
            ? []
            : [
                save("Edit profile", { kind: "edit" }, [
                  field("displayName", "Name", "text", {
                    ...need,
                    maxLength: 150,
                    value: e.displayName,
                  }),
                  field("loginKey", "Login ID", "text", {
                    ...need,
                    maxLength: 128,
                    value: e.loginKey,
                    readOnly: !globalAccess,
                  }),
                  field("email", "Email", "email", {
                    maxLength: 254,
                    value: e.email,
                    hint: "Changing it signs them out, cancels open password links and tells the old address.",
                  }),
                ]),
                ...(e.active && plants.length
                  ? [
                      {
                        ...save("Change role or plant", { kind: "role" }, [
                          field("role", "Role", "select", {
                            ...need,
                            options: roles(globalAccess),
                            value: role?.role,
                          }),
                          field("plantId", "Plant", "select", {
                            ...need,
                            options: pick(plants),
                            value: role?.plantId,
                          }),
                        ]),
                        key: "role",
                        help: "Replaces the current role and signs them out.",
                        button: "Change role",
                      },
                    ]
                  : []),
                ...(e.active
                  ? [
                      ...(e.email
                        ? [
                            link(
                              "password-email",
                              waiting
                                ? "Send the invitation again"
                                : "Send password reset email",
                              "To " + e.email + ". Earlier links stop working.",
                              "Send email",
                            ),
                          ]
                        : []),
                      link(
                        "password-share",
                        "Get a password link to share",
                        share,
                        "Get link",
                      ),
                      ...(e.email
                        ? [
                            link(
                              "app-email",
                              "Send app invitation",
                              "How to install the mobile app, with a personal link to " +
                                e.email +
                                ".",
                              "Send app invitation",
                            ),
                          ]
                        : []),
                      link(
                        "app-share",
                        "Get an app link to share",
                        "Shows a personal link to the installation page. An earlier one stops working.",
                        "Get link",
                      ),
                      link(
                        "app-revoke",
                        "Cancel the app link",
                        "The installation page no longer opens with it. An installed app keeps working.",
                        "Cancel link",
                      ),
                      {
                        ...toggle(kind, id, true, "sessions"),
                        key: "revoke",
                        title: "Sign out everywhere",
                        help: "Ends every session on web and phone.",
                        button: "Sign out everywhere",
                        hidden: { kind: "revoke", id },
                      },
                    ]
                  : []),
                {
                  ...toggle(kind, id, e.active, "employee"),
                  help: e.active
                    ? "Blocks sign-in and ends all sessions."
                    : "Allows sign-in with the same role.",
                },
              ],
        sections: [
          ...(open
            ? [
                {
                  key: "jobs",
                  title: "Open complaints",
                  facts: e.assignedJobs
                    .slice(0, 50)
                    .map(({ complaint: c }) => ({
                      label: c.plant.name,
                      value: c.reference,
                    })),
                },
              ]
            : []),
          ...log(e.affected),
        ],
      };
    }
    case "customers":
    case "dealers": {
      const d = await readContacts(token, kind, { id });
      const r = d.record;
      if (!r) throw new Missing();
      const customer = "links" in r ? r : null,
        dealer = "tokens" in r ? r : null;
      const linked = customer?.links.map((l) => l.plantId).join(",");
      const token_ = dealer?.tokens.at(0);
      const current = token_ && !token_.revokedAt ? token_.id : "";
      const portal = (
        action: string,
        title: string,
        help: string,
        danger = false,
      ): Action => ({
        key: "portal-" + action,
        title,
        help,
        button: title,
        danger,
        command: "dealer-portal",
        hidden: { id, plantId: dealer!.plantId, current, action },
        fields: [],
      });
      const plantBoxes = field("plants", "Linked plants", "plants", {
        options: pick(d.plants),
        value: linked,
      });
      return {
        id,
        title: r.name,
        subtitle: r.code,
        active: r.active,
        facts: facts({
          Code: r.code,
          Type:
            customer &&
            customerKinds.find((k) => k.value === customer.kind)?.label,
          Contact: dealer?.contact,
          Phone: r.phone,
          Email: r.email,
          Address: r.address,
          City: r.city,
          State: r.state?.name,
          "Postal code": r.postalCode,
          Plants: customer?.links.map((l) => l.plant.name).join(", "),
          "Routing plant": dealer?.plant.name,
          Complaints: dealer && dealer._count.complaints,
          "Complaint form":
            dealer && (dealer.publicEnabled ? "Open" : "Closed"),
          "QR code":
            dealer &&
            (current
              ? "Issued " + stamp(token_!.issuedAt)
              : token_
                ? "Cancelled"
                : "Not issued"),
        }),
        notice: d.manage
          ? null
          : "This customer belongs to several plants. IT corrects the details. You can change the links of your own plants.",
        actions: !d.manage
          ? [
              {
                ...save("Change plant links", { action: "links" }, [
                  plantBoxes,
                ]),
                key: "links",
              },
            ]
          : [
              save("Edit details", { action: "save" }, [
                field("name", "Name", "text", {
                  ...need,
                  maxLength: 150,
                  value: r.name,
                }),
                ...(customer
                  ? [
                      field("kind", "Type", "select", {
                        ...need,
                        options: customerKinds,
                        value: customer.kind,
                      }),
                    ]
                  : [
                      field("code", "Dealer code", "text", {
                        ...need,
                        value: r.code,
                        readOnly: true,
                      }),
                      field("contact", "Contact person", "text", {
                        maxLength: 150,
                        value: dealer?.contact,
                      }),
                      field("plantId", "Routing plant", "select", {
                        ...need,
                        options: pick(
                          d.plants.filter(
                            (p) => d.globalAccess || p.id === dealer?.plantId,
                          ),
                        ),
                        value: dealer?.plantId,
                      }),
                    ]),
                ...contactFields(d.states, r),
                ...(customer ? [plantBoxes] : []),
                shared(kind.slice(0, -1)),
              ]),
              ...(dealer
                ? [
                    ...(dealer.publicEnabled
                      ? [
                          ...(!dealer.active
                            ? []
                            : current
                              ? [
                                  portal(
                                    "rotate",
                                    "Replace the QR code",
                                    "The old code stops working at once.",
                                    true,
                                  ),
                                ]
                              : [
                                  portal(
                                    "generate",
                                    "Make a QR code",
                                    "The dealer registers complaints with it.",
                                  ),
                                ]),
                          ...(current
                            ? [
                                portal(
                                  "revoke",
                                  "Cancel the QR code",
                                  "The dealer can no longer use it.",
                                  true,
                                ),
                              ]
                            : []),
                          portal(
                            "disable",
                            "Close the complaint form",
                            "Also cancels the QR code.",
                            true,
                          ),
                        ]
                      : dealer.active
                        ? [
                            portal(
                              "enable",
                              "Open the complaint form",
                              "Lets this dealer register complaints online.",
                            ),
                          ]
                        : []),
                  ]
                : []),
              toggle(kind, id, r.active, kind.slice(0, -1), "action"),
            ],
        ...(dealer && {
          portal: {
            enabled: dealer.publicEnabled && dealer.active,
            current,
            plantId: dealer.plantId,
          },
        }),
        sections: [
          ...(d.registrations.length
            ? [
                {
                  key: "units",
                  title: "Registered products",
                  facts: d.registrations.map((u) => ({
                    label: u.model.code + ", " + u.plant.code,
                    value: u.serialCanonical,
                  })),
                },
              ]
            : []),
          ...log(d.events),
        ],
      };
    }
    case "units": {
      const d = await units(token, { id });
      const u = d.record;
      if (!u) throw new Missing();
      return {
        id,
        title: u.serialCanonical,
        subtitle: u.model.name + ", " + u.plant.name,
        active: u.model.active,
        facts: facts({
          "Serial number": u.serialCanonical,
          Model: u.model.name + " (" + u.model.code + ")",
          Plant: u.plant.name,
          Customer: d.customer
            ? d.customer.name + " (" + d.customer.code + ")"
            : u.customerId
              ? "Belongs to another plant"
              : "Not linked",
          Dealer: d.dealer && d.dealer.name + " (" + d.dealer.code + ")",
          "SAP invoice": u.invoiceRef,
          "Purchase date": u.purchaseDate && dateLabel(u.purchaseDate),
          Remarks: u.remarks,
          Registered: stamp(u.createdAt),
        }),
        notice: null,
        actions: d.manage
          ? [save("Edit details", { kind: "edit" }, unitFields(u))]
          : [],
        sections: log(d.events),
      };
    }
    case "models": {
      const { model: m, manage, events } = await productModels(token, { id });
      if (!m) throw new Missing();
      return {
        id,
        title: m.name,
        subtitle: m.code,
        active: m.active,
        facts: facts({ Code: m.code, Description: m.description }),
        notice: null,
        actions: manage
          ? [
              save("Edit model", { kind: "edit" }, [
                field("name", "Name", "text", {
                  ...need,
                  maxLength: 150,
                  value: m.name,
                }),
                field("description", "Description", "multiline", {
                  maxLength: 1000,
                  value: m.description,
                }),
              ]),
              toggle(kind, id, m.active, "model"),
            ]
          : [],
        sections: log(events),
      };
    }
    case "plants": {
      const { plant: p } = await plants(token, { id });
      if (!p) throw new Missing();
      return {
        id,
        title: p.name,
        subtitle: p.code,
        active: p.active,
        facts: facts({ Code: p.code }),
        notice: null,
        actions: [
          save("Edit plant", { kind: "edit" }, [
            field("code", "Code", "text", {
              ...need,
              maxLength: 64,
              value: p.code,
            }),
            field("name", "Name", "text", {
              ...need,
              maxLength: 150,
              value: p.name,
            }),
          ]),
          toggle(kind, id, p.active, "plant"),
        ],
        sections: log(p.events),
      };
    }
    case "zones":
    case "states": {
      const { record: p } = await places(
        token,
        kind === "zones" ? "zone" : "state",
        { id },
      );
      if (!p) throw new Missing();
      return {
        id,
        title: p.name,
        subtitle: p.code,
        active: p.active,
        facts: facts({ Code: p.code }),
        notice: null,
        actions: [
          save("Edit name", { kind: "edit" }, [
            field("name", "Name", "text", {
              ...need,
              maxLength: 150,
              value: p.name,
            }),
          ]),
          toggle(kind, id, p.active, kind.slice(0, -1)),
        ],
        sections: log(p.events),
      };
    }
  }
}
// The same services and rules as the forms of the web pages.
export async function directorySave(
  token: string,
  kind: DirectoryKind,
  body: Record<string, unknown>,
) {
  const plantList = Array.isArray(body.plants)
    ? body.plants
    : typeof body.plants === "string" && body.plants
      ? body.plants.split(",")
      : [];
  switch (kind) {
    case "employees": {
      // Employees choose their own password. One sent by a client is ignored.
      const input = { ...body };
      delete input.password;
      delete input.repeat;
      const id = await changeEmployee(token, input);
      if (input.kind !== "create") return { id };
      const outcome = await invite(token, id);
      if (outcome === "sent")
        return { id, message: "Added. An invitation was sent by email." };
      // Without an email the link is the invitation, so it is shown at once.
      const made = await sendPasswordLink(token, { id, share: true });
      return {
        id,
        message:
          "Added. " +
          mailReasons[outcome] +
          " Give this link to the employee. It works once, for 3 days, and is shown only now.",
        ...("path" in made && { link: absolute(made.path) }),
      };
    }
    case "customers":
      return changeCustomer(token, { ...body, plants: plantList });
    case "dealers":
      return changeDealer(token, body);
    case "units":
      return changeUnit(token, body);
    case "models":
      return changeModel(token, body);
    case "plants":
      return changePlant(token, body);
    case "zones":
      return changePlace(token, "zone", body);
    case "states":
      return changePlace(token, "state", body);
  }
}
export async function directoryKinds(token: string) {
  const user = await currentEmployee(token);
  const found: DirectoryKind[] = [];
  if (directoryScope(user, "staff.manage")) found.push("employees");
  if (directoryScope(user, "customers.manage")) found.push("customers");
  if (directoryScope(user, "dealers.manage")) found.push("dealers");
  if (directoryScope(user, "units.read")) found.push("units");
  if (directoryScope(user, "models.read")) found.push("models");
  if (permits(user, "access.manage")) found.push("plants", "zones", "states");
  return found;
}
