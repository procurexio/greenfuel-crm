import { expect, it, vi } from "vitest";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { adminFixture } from "./fixture";
import { setup } from "./scenario";
import { phonePhoto } from "../photo";
import { changePush } from "@/features/push/manage";
import { sendBatch, readReceipts, enqueue } from "@/features/push/processor";
import type {
  Outcome,
  PushMessage,
  PushProvider,
} from "@/features/push/provider";
import { changeEmployee } from "@/features/employees/service";
import { androidBuild, installPage } from "@/features/releases/service";
import type {
  Case,
  Home,
  Saved,
  SignedIn,
  PaperPage,
} from "@/features/mobile/contract";
import { plantDay } from "@/lib/time";
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ after: () => {} }));
const routes = import.meta.glob("../../src/app/api/v1/**/route.ts");
// Finds the route file for an address, the way Next.js does.
async function call(
  method: string,
  address: string,
  token?: string | null,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  const url = new URL("/api/v1/" + address, "http://127.0.0.1:3000");
  const want = url.pathname.slice("/api/v1/".length).split("/");
  let best:
    { file: string; params: Record<string, string>; score: number } | undefined;
  for (const file of Object.keys(routes)) {
    const parts = file.split("/api/v1/")[1].replace("/route.ts", "").split("/");
    if (parts.length !== want.length) continue;
    const params: Record<string, string> = {};
    let score = 0;
    const fits = parts.every((p, i) => {
      if (p.startsWith("[")) params[p.slice(1, -1)] = want[i];
      else if (p === want[i]) score++;
      else return false;
      return true;
    });
    if (fits && score > (best?.score ?? -1)) best = { file, params, score };
  }
  if (!best) throw Error("No route for " + address);
  const mod = (await routes[best.file]()) as Record<
    string,
    (r: Request, c: unknown) => Promise<Response>
  >;
  const binary = body instanceof Uint8Array;
  const answer = await mod[method](
    new Request(url, {
      method,
      headers: {
        ...(token && { authorization: "Bearer " + token }),
        "content-type": binary ? "image/jpeg" : "application/json",
        ...headers,
      },
      ...(body !== undefined && {
        body: (binary ? body : JSON.stringify(body)) as BodyInit,
      }),
    }),
    { params: Promise.resolve(best.params) },
  );
  const type = answer.headers.get("content-type") ?? "";
  const data = type.includes("json") ? await answer.json() : null;
  return { status: answer.status, data, answer };
}
async function get<T>(address: string, token: string): Promise<T> {
  const r = await call("GET", address, token);
  if (r.status !== 200)
    throw Error(address + " " + r.status + " " + JSON.stringify(r.data));
  return r.data as T;
}
// Fills a form the way the app does: hidden values, suggested values, then the answers.
async function act(
  token: string,
  c: Case,
  key: string,
  answers: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) {
  const action = [...c.actions, ...c.other].find((a) => a.key === key);
  if (!action)
    throw Error(
      key + " is not offered, only " + c.actions.map((a) => a.key).join(),
    );
  const suggested = Object.fromEntries(
    action.fields
      .filter((f) => f.value !== undefined)
      .map((f) => [f.name, f.value]),
  );
  for (const f of action.fields)
    if (
      f.required &&
      answers[f.name] === undefined &&
      suggested[f.name] === undefined
    )
      throw Error(key + " needs " + f.name);
  return call(
    "POST",
    action.command,
    token,
    { ...action.hidden, ...suggested, ...answers },
    headers,
  );
}
it("takes a complaint from registration to closure through the mobile API", async () => {
  await adminFixture(async (admin, local) => {
    const t = await setup(admin, local);
    const open = (desk: string, id: string, token: string) =>
      get<Case>("cases/" + desk + "/" + id, token);
    // No token, a wrong token and a cookie open nothing.
    expect((await call("GET", "home")).status).toBe(401);
    expect((await call("GET", "home", "x".repeat(43))).status).toBe(401);
    expect(
      (
        await call("GET", "home", null, undefined, {
          cookie: "greenfuel_session=" + local,
        })
      ).status,
    ).toBe(401);

    const session = await get<SignedIn["session"]>(
      "auth/session",
      t.engineer.token,
    );
    expect(session.user.role).toBe("FIELD_ENGINEER");
    expect(session.areas).toEqual(["my-complaints", "calendar"]);
    const boss = await get<SignedIn["session"]>("auth/session", local);
    expect(boss.areas).toEqual(
      expect.arrayContaining([
        "complaints",
        "approvals",
        "reports",
        "employees",
      ]),
    );
    expect(boss.areas).not.toContain("releases");
    expect(boss.areas).not.toContain("plants");

    // Registration with a key. The repeated submission answers the same and adds nothing.
    const key = crypto.randomUUID();
    const state = await t.db.state.findFirstOrThrow({
      where: { active: true },
    });
    const serial = "007-" + t.tag;
    const intake = {
      action: "create",
      requestId: key,
      plantId: t.plantId,
      source: "Call",
      complaintDate: plantDay(new Date()),
      customerId: "new",
      name: t.tag,
      kind: "COMPANY",
      confirmed: "yes",
      stateId: state.id,
      phone: "9876500000",
      address: "Synthetic road",
      city: "Test",
      postalCode: "123456",
      issue: "No power",
      description: "It does not start",
      mode: "register",
      serial,
      modelId: t.modelId,
    };
    const first = await call("POST", "complaints", local, intake, {
      "idempotency-key": key,
    });
    expect(first.status).toBe(200);
    const { id } = first.data as Saved;
    const second = await call("POST", "complaints", local, intake, {
      "idempotency-key": key,
    });
    expect(second.data).toEqual({ id, replayed: true });
    const other = await call(
      "POST",
      "complaints",
      local,
      { ...intake, issue: "Else" },
      { "idempotency-key": key },
    );
    expect(other.data.error.code).toBe("KEY_REUSED");
    // Field errors name the field.
    const bad = await call("POST", "complaints", local, {
      ...intake,
      requestId: crypto.randomUUID(),
      address: "",
    });
    expect(bad.status).toBe(422);
    expect(bad.data.error.fields.address).toBeTruthy();

    // A phone is registered before the assignment, so it hears about it.
    const phone = (n: string) =>
      "ExponentPushToken[" + n + t.tag + "0000000000]";
    const device = await call("POST", "devices", t.engineer.token, {
      token: phone("a"),
      platform: "android",
      name: "Test phone",
      appVersion: "1.0.0",
    });
    expect(device.status).toBe(200);

    let c = await open("Admin", id, local);
    expect(c.work.step?.title).toBe("Assign an engineer");
    expect(
      (await call("GET", "cases/Engineer/" + id, t.engineer.token)).status,
    ).toBe(404);
    expect(
      (await act(local, c, "assign", { engineerId: t.engineer.id })).status,
    ).toBe(200);

    // The engineer sees it, others do not.
    const home = await get<Home>("home", t.engineer.token);
    expect(home.desks[0].mine.map((w) => w.id)).toContain(id);
    expect(home.unread).toBeGreaterThan(0);
    expect(
      (await call("GET", "cases/Admin/" + id, t.engineer.token)).status,
    ).toBe(403);
    expect((await call("GET", "complaints", t.engineer.token)).status).toBe(
      403,
    );
    expect((await call("GET", "my-complaints", t.brc.token)).status).toBe(403);

    // Push: one message per phone, without personal data, and never twice.
    const sent: PushMessage[] = [];
    const provider: PushProvider = {
      send: async (m) => {
        sent.push(...m);
        return m.map((x) => ({ state: "accepted", providerId: x.id }));
      },
      receipts: async (ids) => new Map(ids.map((i) => [i, "ok"])),
    };
    const only = t.engineer.id;
    const push = async () => {
      sent.length = 0;
      await enqueue(t.db, only);
      await sendBatch(t.db, provider, only);
      return sent.map((m) => m.title);
    };
    expect(await push()).toEqual(["New complaint assigned to you"]);
    const [message] = sent;
    expect(message.token).toBe(phone("a"));
    expect(JSON.stringify(message)).not.toMatch(/98765|Synthetic|007-/);
    expect(message.channel).toBe("assignments");
    expect(await push()).toEqual([]);
    await readReceipts(t.db, provider, -1000);
    const [delivery] = await t.db.pushDelivery.findMany({
      where: { device: { userId: only } },
    });
    expect(delivery.status).toBe("HANDED_OVER");
    // The tap is resolved with the access of that moment.
    const target = await get<{ desk: string; id: string }>(
      "notifications/" + message.data.notice,
      t.engineer.token,
    );
    expect(target).toEqual({ desk: "Engineer", id });
    expect(
      (await call("GET", "notifications/" + message.data.notice, t.brc.token))
        .status,
    ).toBe(404);

    // Schedule, then two copies of the same report at once. One visit is written.
    c = await open("Engineer", id, t.engineer.token);
    expect(c.contact.phone).toBe("9876500000");
    expect(c.actions.map((a) => a.key)).toEqual(["schedule"]);
    expect(
      (await act(t.engineer.token, c, "schedule", { plannedTime: "14:30" }))
        .status,
    ).toBe(200);
    // The old form is refused, and the newer record stays.
    const stale = await act(t.engineer.token, c, "schedule", {
      plannedDate: "2099-01-01",
    });
    expect(stale.data.error.code).toBe("STALE");
    c = await open("Engineer", id, t.engineer.token);
    expect(c.visit?.expectedSerial).toBe(serial);
    expect(c.work.time).toBe("14:30");
    const visit = {
      ...c.actions[0].hidden,
      kind: "report",
      actualDate: plantDay(new Date()),
      available: "yes",
      inspected: "yes",
      observedSerial: serial,
      condition: "Used",
      problem: "No power",
      findings: "Board burnt",
      outcome: "RTP_RECOMMENDED",
      reason: "Needs the workshop",
    };
    const once = { "idempotency-key": crypto.randomUUID() };
    const both = await Promise.all([
      call("POST", "visits", t.engineer.token, visit, once),
      call("POST", "visits", t.engineer.token, visit, once),
    ]);
    expect(both.map((r) => r.status)).toEqual([200, 200]);
    expect(
      (await call("POST", "visits", t.engineer.token, visit, once)).data
        .replayed,
    ).toBe(true);
    expect(
      await t.db.fieldVisit.count({
        where: { assignment: { complaintId: id }, kind: "report" },
      }),
    ).toBe(1);
    c = await open("Engineer", id, t.engineer.token);
    expect(c.work.status).toBe("RTP_PENDING");
    expect(c.actions).toEqual([]);

    // Notes and photos, also with a key.
    const picture = new Uint8Array(phonePhoto);
    const shot = { "idempotency-key": crypto.randomUUID() };
    for (const replayed of [undefined, true])
      expect(
        (
          await call(
            "POST",
            "cases/Engineer/" + id + "/photos?kind=fault",
            t.engineer.token,
            picture,
            shot,
          )
        ).data.replayed,
      ).toBe(replayed);
    expect(
      (
        await call(
          "POST",
          "cases/Engineer/" + id + "/notes",
          t.engineer.token,
          { body: "Gate code at reception" },
        )
      ).status,
    ).toBe(200);

    // Approval on the phone.
    const waiting = await get<{ items: { id: string; reference: string }[] }>(
      "rtp?status=PENDING&q=" + c.work.reference,
      local,
    );
    c = await open("Approval", waiting.items[0].id, local);
    expect(c.room.photos).toHaveLength(1);
    expect(c.actions.map((a) => a.key)).toEqual(["approve", "reject"]);
    expect(
      (await act(local, c, "reject", { reviewed: "yes", notes: " " })).status,
    ).toBe(422);
    expect((await act(local, c, "approve", { reviewed: "yes" })).status).toBe(
      200,
    );

    // Plant Team: drop-off, gate, GRN, handover.
    const list = await get<{ items: { requestId: string; phone: string }[] }>(
      "plant-receipts?q=" + c.work.reference,
      t.team.token,
    );
    const request = list.items[0].requestId;
    expect(list.items[0].phone).toBe("9876500000");
    const team = () => open("Team", request, t.team.token);
    const ok = async (r: ReturnType<typeof act>) => {
      const { status, data } = await r;
      if (status !== 200) throw Error(JSON.stringify(data));
    };
    await ok(act(t.team.token, await team(), "dropoff"));
    await ok(
      act(t.team.token, await team(), "gate", {
        person: "Customer",
        serial,
        condition: "Used",
        confirmed: "yes",
      }),
    );
    await ok(
      act(t.team.token, await team(), "grn", { reference: "GRN-" + t.tag }),
    );
    expect(
      (await call("GET", "cases/BRC/" + request, t.brc.token)).status,
    ).toBe(404);
    await ok(
      act(t.team.token, await team(), "handover", {
        condition: "Used",
        employeeId: t.brc.id,
      }),
    );

    // Repair Centre: it never receives the phone or the address.
    const brc = () => open("BRC", request, t.brc.token);
    const seen = JSON.stringify(await brc());
    expect(seen).not.toMatch(/98765|Synthetic road/);
    expect(JSON.stringify(await get("home", t.brc.token))).not.toMatch(
      /98765|Synthetic road/,
    );
    await ok(act(t.brc.token, await brc(), "inspect"));
    await ok(
      act(t.brc.token, await brc(), "diagnose", {
        fault: "Board",
        cause: "Water",
        condition: "Used",
        findings: "Burnt",
        recommendation: "Replace",
      }),
    );
    await ok(act(t.brc.token, await brc(), "start"));
    await ok(
      act(t.brc.token, await brc(), "part", { part: "Board", reason: "Burnt" }),
    );
    const done = { work: "New board", result: "Works", remarks: "Tested" };
    await ok(act(t.brc.token, await brc(), "complete", done));
    await ok(
      act(t.brc.token, await brc(), "fail", {
        reason: "Noise",
        checks: "Load",
        result: "Bad",
        observations: "Noise",
      }),
    );
    expect((await brc()).actions.map((a) => a.title)).toContain(
      "Start the rework",
    );
    await ok(act(t.brc.token, await brc(), "start"));
    await ok(act(t.brc.token, await brc(), "complete", done));
    await ok(
      act(t.brc.token, await brc(), "pass", {
        checks: "Load",
        result: "Good",
        observations: "None",
      }),
    );
    await ok(act(t.brc.token, await brc(), "ready", { remarks: "Box" }));
    await ok(
      act(t.brc.token, await brc(), "dc", {
        number: "DC-" + t.tag,
        verified: "yes",
      }),
    );
    await ok(
      act(t.brc.token, await brc(), "prepare", {
        courier: "Courier",
        tracking: "TR-" + t.tag,
        packaging: "Box",
      }),
    );
    const wrong = await act(t.brc.token, await brc(), "dispatch", {
      serial: "other",
      confirmed: "yes",
    });
    expect(wrong.data.error.message).toContain("does not match");
    await ok(
      act(t.brc.token, await brc(), "dispatch", { serial, confirmed: "yes" }),
    );
    await ok(act(t.brc.token, await brc(), "deliver", { source: "Call" }));
    c = await open("Admin", id, local);
    await ok(
      act(local, c, "close", {
        reason: "Board replaced",
        remarks: "Called the customer",
      }),
    );
    c = await open("Admin", id, local);
    expect(c.work.closed).toBe(true);
    expect(c.other.map((a) => a.key)).toEqual(
      expect.arrayContaining(["reopen", "repeat"]),
    );
    // The papers are the ones of the web, and each desk gets only its own.
    expect(c.papers?.map((p) => p.kind)).toEqual(["job", "grn", "challan"]);
    const printed = await get<PaperPage>("papers/challan/" + id, local);
    expect(printed.title).toBe("Delivery challan " + c.work.reference);
    expect(printed.html).toContain(serial);
    expect(printed.html).not.toMatch(/<script|<link|https?:\/\/(?!www\.w3)/);
    expect(
      (await get<PaperPage>("papers/job/" + id, t.brc.token)).html,
    ).not.toContain("9876500000");
    expect(
      (await call("GET", "papers/grn/" + id, t.engineer.token)).status,
    ).toBe(403);
    expect((await call("GET", "papers/bill/" + id, local)).status).toBe(404);
    // Repeat complaint: the app fills in its own request id.
    const again = crypto.randomUUID();
    const repeat = await act(local, c, "repeat", {
      requestId: again,
      source: "Call",
      issue: "Again",
      description: "Again",
    });
    expect(repeat.status).toBe(200);
    const history = await open("Admin", (repeat.data as Saved).id, local);
    expect(history.tags[0]).toContain("Repeat of");

    // Reports, overview, calendar, search and activity answer with plain values.
    for (const [address, token] of [
      ["overview", local],
      ["overview", admin],
      ["reports?report=visits", local],
      ["reports?report=lifecycle&q=" + t.tag, local],
      ["pending", local],
      ["calendar", local],
      ["calendar", t.engineer.token],
      ["activity", local],
      ["mail", admin],
      ["search?q=" + t.tag, t.engineer.token],
      ["account", t.engineer.token],
      ["complaints/options", local],
      [
        "complaints/lookup?kind=customer&q=" + t.tag + "&plantId=" + t.plantId,
        local,
      ],
      ["home", admin],
      [
        "complaints/lookup?kind=unit&q=" + serial + "&plantId=" + t.plantId,
        local,
      ],
    ])
      expect(JSON.stringify(await get(address, token))).not.toMatch(
        /passwordHash|password_hash|tokenDigest|submissionHash|original"/,
      );
    for (const kind of Object.keys({
      employees: 1,
      customers: 1,
      dealers: 1,
      units: 1,
      models: 1,
      plants: 1,
      zones: 1,
      states: 1,
    })) {
      const rows = await get<{ items: { id: string }[] }>(
        "directory/" + kind,
        admin,
      );
      if (rows.items[0])
        await get("directory/" + kind + "/" + rows.items[0].id, admin);
      if (kind !== "units") await get("directory/" + kind + "?new=1", admin);
    }
    expect((await call("GET", "directory/plants", local)).status).toBe(403);
    expect(
      (await call("GET", "directory/employees", t.engineer.token)).status,
    ).toBe(403);
    expect((await call("GET", "overview", t.team.token)).status).toBe(404);
    const sheet = await call(
      "GET",
      "reports/export?report=lifecycle&q=" + t.tag,
      local,
    );
    expect(sheet.answer.headers.get("content-type")).toContain("spreadsheetml");
    expect((await call("GET", "reports/export", t.engineer.token)).status).toBe(
      403,
    );
  });
});
it("stops push messages when access ends and keeps channels apart", async () => {
  await adminFixture(async (admin, local) => {
    const t = await setup(admin, local);
    const token = "ExponentPushToken[z" + t.tag + "0000000000]";
    const register = (who: string) =>
      call("POST", "devices", who, {
        token,
        platform: "ios",
        name: "Shared",
        appVersion: "1",
      });
    const sent: string[] = [];
    let next: Outcome | null = null;
    const provider: PushProvider = {
      send: async (m) => {
        sent.push(...m.map((x) => x.title));
        return m.map((x) => next ?? { state: "accepted", providerId: x.id });
      },
      receipts: async () => new Map(),
    };
    const run = async (id = t.engineer.id) => {
      sent.length = 0;
      await enqueue(t.db, id);
      await sendBatch(t.db, provider, id);
      return [...sent];
    };
    const last = () =>
      t.db.pushDelivery.findFirst({
        where: { device: { userId: t.engineer.id } },
        orderBy: { createdAt: "desc" },
      });
    const fresh = async () => {
      const id = await t.intake({
        mode: "register",
        serial: "S-" + crypto.randomUUID(),
        modelId: t.modelId,
      });
      await t.assign(id);
      return id;
    };
    expect((await register("x".repeat(43))).status).toBe(401);
    expect(
      (
        await call("POST", "devices", t.engineer.token, {
          token: "http://evil",
          platform: "ios",
        })
      ).status,
    ).toBe(422);
    await register(t.engineer.token);
    await register(t.engineer.token);
    expect(
      await t.db.pushDevice.count({ where: { token, revokedAt: null } }),
    ).toBe(1);

    // A temporary problem is tried again later, a removed app ends the registration.
    const id = await fresh();
    next = { state: "retry", reason: "HTTP503" };
    await run();
    expect(await last()).toMatchObject({
      status: "PENDING",
      attempts: 1,
      lastError: "HTTP503",
    });
    await t.db.pushDelivery.updateMany({
      where: { id: (await last())!.id },
      data: { nextAttemptAt: new Date(0) },
    });
    // The complaint moved to someone else before the retry, so nothing is sent.
    const password = crypto.randomUUID(),
      loginKey = crypto.randomUUID();
    const second = await changeEmployee(local, {
      kind: "create",
      loginKey,
      displayName: "Second " + t.tag,
      password,
      repeat: password,
      role: "FIELD_ENGINEER",
      plantId: t.plantId,
      email: "",
    });
    const c = await t.row(id);
    await (
      await import("@/features/assignments/service")
    ).manageAssignment(local, {
      action: "assign",
      id,
      version: c.version,
      engineerId: second,
      reason: "Leave",
    });
    next = null;
    expect(await run()).toEqual([]);
    expect(await last()).toMatchObject({
      status: "SKIPPED",
      lastError: "NO_ACCESS",
    });

    // Events without approval stay quiet until IT switches them on. Only IT can.
    const visited = await fresh();
    expect(await run()).toHaveLength(1);
    await t.visit(visited, {
      ...t.fixed,
      observedSerial: (await t.row(visited)).reportedSerial,
    });
    await t.close(visited);
    expect(await run()).toEqual([]);
    await expect(
      changePush(local, { action: "enable", type: "complaint.close" }),
    ).rejects.toThrow("Access denied");
    await expect(
      changePush(admin, { action: "enable", type: "escalation.raise" }),
    ).rejects.toThrow();
    if (
      (
        await t.db.pushPolicy.findUnique({
          where: { eventType: "complaint.close" },
        })
      )?.enabled
    )
      await changePush(admin, { action: "disable", type: "complaint.close" });
    await changePush(admin, { action: "enable", type: "complaint.close" });
    // Nothing from before the switch.
    expect(await run()).toEqual([]);
    expect(
      (
        await t.db.mailPolicy.findUnique({
          where: { eventType: "complaint.close" },
        })
      )?.enabled ?? false,
    ).toBe(false);

    next = { state: "gone" };
    await fresh();
    await run();
    expect(
      await t.db.pushDevice.count({ where: { token, revokedAt: null } }),
    ).toBe(0);
    next = null;

    // Someone else signs in on the same phone. The first person's messages stop there.
    await register(t.engineer.token);
    await register(t.team.token);
    await fresh();
    expect(await run()).toEqual([]);
    // Signing out ends the messages of the phone.
    await register(t.engineer.token);
    await fresh();
    expect(
      (await call("DELETE", "auth/session", t.engineer.token)).status,
    ).toBe(204);
    expect((await call("GET", "home", t.engineer.token)).status).toBe(401);
    expect(await run()).toEqual([]);
    await changePush(admin, { action: "disable", type: "complaint.close" });
  });
});
it("offers app builds only through personal links", async () => {
  await adminFixture(async (admin, local) => {
    const t = await setup(admin, local);
    const folder = join(process.env.CRM_STORAGE_DIR!, "releases");
    await mkdir(folder, { recursive: true });
    // At least 2, so that an older build exists on a new database too.
    const build =
      1 +
      ((await t.db.appRelease.aggregate({ _max: { build: true } }))._max
        .build ?? 1);
    const file = "greenfuel-" + build + ".apk";
    await writeFile(join(folder, file), "synthetic");
    const create = {
      action: "create",
      platform: "android",
      version: "1.0.0",
      build,
      notes: "First",
      source: file,
    };
    expect((await call("POST", "releases", local, create)).status).toBe(403);
    for (const source of ["missing.apk", "../" + file, "C:\\x.apk"])
      expect(
        (await call("POST", "releases", admin, { ...create, source })).status,
      ).toBe(409);
    const { id } = (await call("POST", "releases", admin, create))
      .data as Saved;
    const check = (at: number, more = "") =>
      get<{ available: boolean; required: boolean; installUrl: string | null }>(
        "update?platform=android&build=" + at + more,
        t.engineer.token,
      );
    expect((await check(build - 1)).available).toBe(false);
    expect(
      (await call("POST", "releases", admin, { action: "publish", id })).status,
    ).toBe(200);
    expect(await check(build - 1)).toMatchObject({
      available: true,
      required: false,
      installUrl: null,
    });
    expect(await check(build)).toMatchObject({ available: false });
    const { installUrl } = await check(build - 1, "&link=1");
    const secret = (link: string | null | undefined) =>
      new URL(link!).searchParams.get("token");
    expect(
      await new Response((await androidBuild(secret(installUrl)))!.body).text(),
    ).toBe("synthetic");
    // A forced update needs its own approval.
    expect(
      (
        await call("POST", "releases", admin, {
          action: "minimum",
          id,
          minimumBuild: build,
        })
      ).status,
    ).toBe(422);
    await call("POST", "releases", admin, {
      action: "minimum",
      id,
      minimumBuild: build,
      approved: "yes",
    });
    expect((await check(build - 1)).required).toBe(true);

    // Invitations: email is off, so the administrator gets the link. A newer one ends the older.
    const invite = async (
      action: string,
      who = local,
      target = t.engineer.id,
    ) =>
      (await call("POST", "employee-links", who, { id: target, action }))
        .data as Saved & { error?: unknown };
    const one = await invite("app-email");
    expect(one.message).toContain("switched off");
    expect((await installPage(secret(one.link)))?.user.displayName).toContain(
      t.tag,
    );
    const two = await invite("app-share");
    expect(await installPage(secret(one.link))).toBeNull();
    expect(await installPage(secret(two.link))).not.toBeNull();
    await invite("app-revoke");
    expect(await androidBuild(secret(two.link))).toBeNull();
    expect(
      (
        await call("POST", "employee-links", t.engineer.token, {
          id: t.team.id,
          action: "app-share",
        })
      ).status,
    ).toBe(403);
    const three = await invite("app-share");
    await call("POST", "releases", admin, { action: "withdraw", id });
    expect((await check(build - 1)).available).toBe(false);
    expect((await installPage(secret(three.link)))?.android?.id).not.toBe(id);
  });
});
