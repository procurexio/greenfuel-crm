import "server-only";
import { deliveries, display } from "../notifications/server/management";
import { policy } from "../notifications/server/registry";
import { pushPolicies } from "../push/manage";
import { note } from "../push/events";
import { ownerName } from "../journey/steps";
import { releases } from "../releases/service";
import type { Action, MailStatus, Releases } from "./contract";
import { field, need } from "./base";
const audience: Record<string, string> = {
  ...ownerName,
  IT: "Application Administrator",
  Designated: "Nobody yet",
  Participants: "People in the escalation",
};
export async function mailStatus(
  token: string,
  query: Record<string, string>,
): Promise<MailStatus> {
  const { page, status, type, q } = query;
  const d = await deliveries(token, { page, status, type, q });
  const push = await pushPolicies(token);
  return {
    canManage: d.global,
    events: [
      ...d.policies.map((e) => ({
        type: e.type,
        title: e.title,
        audience: e.roles.map((r) => audience[r] ?? r).join(", "),
        email: e.on,
        push: push.has(e.type),
        canChange: d.global && e.type !== "escalation.raise",
      })),
      {
        type: note,
        title: "New note",
        audience: "People working on the case",
        email: false,
        push: push.has(note),
        canChange: d.global,
      },
    ],
    page: d.f.page,
    more: d.more,
    items: d.rows.map((r) => ({
      id: r.id,
      title: policy(r.eventType)?.title ?? r.eventType,
      to: r.name,
      reference: r.complaint?.reference ?? null,
      status: display(r.status),
      at: (r.sentAt ?? r.createdAt).toISOString(),
      canRetry:
        d.global && !!r.complaint && ["FAILED", "SKIPPED"].includes(r.status),
    })),
  };
}
export async function releaseList(token: string): Promise<Releases> {
  const rows = await releases(token);
  const command = "releases" as const;
  return {
    items: rows.map((r) => {
      const live = r.publishedAt && !r.withdrawnAt;
      const actions: Action[] = [
        live
          ? {
              key: "withdraw",
              title: "Withdraw this build",
              help: "The installation page offers the previous one again. Installed apps keep working.",
              button: "Withdraw",
              danger: true,
              command,
              hidden: { action: "withdraw", id: r.id },
              fields: [],
            }
          : {
              key: "publish",
              title: "Publish this build",
              help: "Installed apps show that an update is available.",
              button: "Publish",
              command,
              hidden: { action: "publish", id: r.id },
              fields: [],
            },
        {
          key: "minimum",
          title: "Change the oldest build that may be used",
          help: "Older apps must update before they can continue. Leave it at 1 for no forced update.",
          button: "Save",
          command,
          hidden: { action: "minimum", id: r.id },
          fields: [
            field("minimumBuild", "Oldest build allowed", "number", {
              ...need,
              value: String(r.minimumBuild),
              max: String(r.build),
            }),
            field(
              "approved",
              "GreenFuel approved this forced update",
              "check",
              need,
            ),
          ],
        },
      ];
      return {
        id: r.id,
        platform: r.platform as "android" | "ios",
        version: r.version,
        build: r.build,
        minimumBuild: r.minimumBuild,
        notes: r.notes,
        source: r.file ?? r.url ?? "",
        state: live ? "published" : r.withdrawnAt ? "withdrawn" : "draft",
        publishedAt: r.publishedAt?.toISOString() ?? null,
        actions,
      };
    }),
    add: {
      key: "create",
      title: "Add a build",
      button: "Add build",
      help: "Saved as a draft. Nobody sees it until you publish it.",
      command,
      hidden: { action: "create" },
      fields: [
        field("platform", "Platform", "select", {
          ...need,
          options: [
            { value: "android", label: "Android" },
            { value: "ios", label: "iPhone and iPad" },
          ],
        }),
        field("version", "Version", "text", {
          ...need,
          hint: "For example 1.2.0",
        }),
        field("build", "Build number", "number", need),
        field("source", "APK file name, or iOS installation link", "text", {
          ...need,
          maxLength: 1000,
          hint: "Copy the signed APK to the releases folder on the server first.",
        }),
        field("notes", "What is new?", "multiline", {
          ...need,
          maxLength: 2000,
        }),
      ],
    },
  };
}
