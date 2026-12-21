import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { BASE_URL, Session, TEST_PASSWORD, firstTown, newUser, ownerSession, uniqueEmail } from "./client";

describe("server basics", () => {
  test("serves the app and sends security headers", async () => {
    const res = await fetch(BASE_URL + "/");
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-powered-by"), null);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.ok(res.headers.get("referrer-policy"));
    assert.ok(res.headers.get("x-frame-options") || /frame-ancestors/.test(res.headers.get("content-security-policy") || ""));
  });

  test("unknown API path answers 404 JSON, not the web page", async () => {
    const res = await new Session().get("/api/definitely-not-a-route");
    assert.equal(res.status, 404);
    assert.equal(res.json.message, "Not found");
  });

  test("public config lists feature switches", async () => {
    const res = await new Session().get("/api/config");
    assert.equal(res.status, 200);
    for (const key of ["directory", "badges", "billing", "autofill"]) {
      assert.equal(typeof res.json.features[key], "boolean");
    }
  });

  test("oversized JSON body is refused with a plain message", async () => {
    const { session } = await newUser("big");
    const res = await session.post("/api/permits", { notes: "x".repeat(400_000) });
    assert.equal(res.status, 413);
    assert.match(res.json.message, /too large/i);
  });
});

describe("accounts", () => {
  test("register, read account, sign out, sign in", async () => {
    const session = new Session();
    const email = uniqueEmail("acct");
    const reg = await session.post("/api/auth/register", { email, password: TEST_PASSWORD, firstName: "Ana" });
    assert.equal(reg.status, 201);
    assert.equal(reg.json.user.email, email);
    assert.equal(reg.json.user.passwordHash, undefined, "password hash must never be returned");
    assert.match(reg.headers.getSetCookie().join(";"), /HttpOnly/i);
    assert.match(reg.headers.getSetCookie().join(";"), /SameSite=Lax/i);

    const me = await session.get("/api/auth/user");
    assert.equal(me.status, 200);
    assert.equal(me.json.passwordHash, undefined);

    assert.equal((await session.post("/api/auth/logout")).status, 200);
    assert.equal((await session.get("/api/auth/user")).status, 401);

    const login = await session.post("/api/auth/login", { email: email.toUpperCase(), password: TEST_PASSWORD });
    assert.equal(login.status, 200, "email is not case sensitive");
    assert.equal((await session.get("/api/auth/user")).status, 200);
  });

  test("rejects weak input and duplicate email", async () => {
    const s = new Session();
    assert.equal((await s.post("/api/auth/register", { email: "nope", password: TEST_PASSWORD })).status, 400);
    assert.equal((await s.post("/api/auth/register", { email: uniqueEmail(), password: "short" })).status, 400);
    const { email } = await newUser("dup");
    const again = await new Session().post("/api/auth/register", { email, password: TEST_PASSWORD });
    assert.equal(again.status, 400);
    assert.match(again.json.message, /already exists/);
  });

  test("wrong password and unknown email give the same answer", async () => {
    const { email } = await newUser("wrong");
    const a = await new Session().post("/api/auth/login", { email, password: "not the password" });
    const b = await new Session().post("/api/auth/login", { email: uniqueEmail("ghost"), password: "not the password" });
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
    assert.equal(a.json.message, b.json.message);
  });

  test("no password is written in the seed code", async () => {
    const seed = fs.readFileSync(new URL("../../server/seed.ts", import.meta.url), "utf8");
    assert.doesNotMatch(seed, /password\s*=\s*["'`][^"'`]+["'`]/i);
    const users = await (await ownerSession()).get("/api/admin/users");
    const emails = users.json.map((u: any) => u.email);
    assert.ok(emails.every((e: string) => e.endsWith("@example.com")), "a fresh database only has the env-configured owner and test accounts");
  });

  test("password reset: link by email, one use, old password stops working", async () => {
    const outbox = process.env.EMAIL_OUTBOX_FILE;
    assert.ok(outbox, "EMAIL_OUTBOX_FILE must be set for this test");
    const { email, session } = await newUser("reset");

    const unknown = await new Session().post("/api/auth/forgot-password", { email: uniqueEmail("nobody") });
    const known = await new Session().post("/api/auth/forgot-password", { email });
    assert.equal(known.status, 200);
    assert.equal(unknown.status, 200);
    assert.equal(known.json.message, unknown.json.message, "must not reveal whether the account exists");

    const lines = fs.readFileSync(outbox!, "utf8").trim().split("\n").map((l) => JSON.parse(l));
    const mail = lines.reverse().find((m) => m.to === email);
    assert.ok(mail, "reset email written to the outbox");
    const token = /token=([0-9a-f]+)/.exec(mail.text)?.[1];
    assert.ok(token);

    const short = await new Session().post("/api/auth/reset-password", { token, password: "short" });
    assert.equal(short.status, 400);

    const newPassword = "a brand new passphrase";
    const reset = await new Session().post("/api/auth/reset-password", { token, password: newPassword });
    assert.equal(reset.status, 200);

    assert.equal((await session.get("/api/auth/user")).status, 401, "existing sessions are signed out");
    assert.equal((await new Session().post("/api/auth/reset-password", { token, password: newPassword })).status, 400, "link works once");
    assert.equal((await new Session().post("/api/auth/login", { email, password: TEST_PASSWORD })).status, 401);
    assert.equal((await new Session().post("/api/auth/login", { email, password: newPassword })).status, 200);
  });

  test("change password while signed in", async () => {
    const { session, email } = await newUser("change");
    assert.equal((await session.post("/api/auth/change-password", { currentPassword: "wrong", newPassword: "another long password" })).status, 400);
    assert.equal((await session.post("/api/auth/change-password", { currentPassword: TEST_PASSWORD, newPassword: "another long password" })).status, 200);
    assert.equal((await new Session().post("/api/auth/login", { email, password: "another long password" })).status, 200);
  });

  test("changing the password signs out other devices and cancels reset links already sent", async () => {
    const outbox = process.env.EMAIL_OUTBOX_FILE!;
    const { session, email } = await newUser("change2");
    const otherDevice = new Session();
    assert.equal((await otherDevice.post("/api/auth/login", { email, password: TEST_PASSWORD })).status, 200);
    await new Session().post("/api/auth/forgot-password", { email });
    const mail = fs.readFileSync(outbox, "utf8").trim().split("\n").map((l) => JSON.parse(l)).reverse().find((m) => m.to === email);
    const token = /token=([0-9a-f]+)/.exec(mail.text)?.[1];

    const same = await session.post("/api/auth/change-password", { currentPassword: TEST_PASSWORD, newPassword: TEST_PASSWORD });
    assert.equal(same.status, 400, "the new password must differ");
    const changed = await session.post("/api/auth/change-password", { currentPassword: TEST_PASSWORD, newPassword: "another long password" });
    assert.equal(changed.status, 200);

    assert.equal((await session.get("/api/auth/user")).status, 200, "this device stays signed in");
    assert.equal((await otherDevice.get("/api/auth/user")).status, 401, "other devices are signed out");
    const reuse = await new Session().post("/api/auth/reset-password", { token, password: "attacker chosen password" });
    assert.equal(reuse.status, 400, "a reset link from before the change no longer works");
  });

  test("passwords that are guessed first are refused", async () => {
    for (const password of ["password", "12345678", "aaaaaaaaaa", "Password123"]) {
      const res = await new Session().post("/api/auth/register", { email: uniqueEmail("weak"), password });
      assert.equal(res.status, 400, password);
      assert.match(res.json.message, /easy to guess/);
    }
    const email = uniqueEmail("selfsame");
    assert.equal((await new Session().post("/api/auth/register", { email, password: email })).status, 400);
  });

  test("closing a recommended tool is saved to the account", async () => {
    const { session, email } = await newUser("tool");
    assert.equal((await new Session().post("/api/me/dismissed-tools", { toolId: "tabl" })).status, 401);
    assert.equal((await session.post("/api/me/dismissed-tools", { toolId: "<script>" })).status, 400);
    const saved = await session.post("/api/me/dismissed-tools", { toolId: "tabl" });
    assert.deepEqual(saved.json.dismissedTools, ["tabl"]);
    await session.post("/api/me/dismissed-tools", { toolId: "tabl" });
    const elsewhere = new Session();
    const login = await elsewhere.post("/api/auth/login", { email, password: TEST_PASSWORD });
    assert.deepEqual(login.json.user.dismissedTools, ["tabl"], "remembered on another device, once only");
  });

  test("cross-site POST is refused", async () => {
    const { session } = await newUser("csrf");
    const res = await session.post("/api/auth/logout", {}, { Origin: "https://evil.example" });
    assert.equal(res.status, 403);
    assert.equal((await session.get("/api/auth/user")).status, 200, "still signed in");
    const sameSite = await session.post("/api/auth/logout", {}, { Origin: BASE_URL });
    assert.equal(sameSite.status, 200);
  });

  test("sign-in is paused after repeated wrong passwords", async () => {
    // A separate client address so the pause does not affect the other tests.
    const s = new Session({ "X-Forwarded-For": "203.0.113.77" });
    const email = uniqueEmail("brute");
    let last = 0;
    for (let i = 0; i < 12; i++) {
      last = (await s.post("/api/auth/login", { email, password: "wrong password " + i })).status;
    }
    assert.equal(last, 429);
  });
});

describe("signed-out access", () => {
  const protectedGets = [
    "/api/profiles", "/api/permits", "/api/badges", "/api/vault", "/api/suppliers", "/api/me/role",
    "/api/billing/status", "/api/admin/users", "/api/admin/configs", "/api/admin/forms", "/api/admin/town-requests",
    "/api/admin/claim-requests", "/api/admin/reviews", "/api/admin/crawler/stats", "/api/admin/orchestrator/emails",
  ];
  for (const path of protectedGets) {
    test(`GET ${path} needs sign-in`, async () => {
      const res = await new Session().get(path);
      assert.ok([401, 404].includes(res.status), `${path} answered ${res.status}`);
    });
  }

  test("towns are public and carry a verification block", async () => {
    const res = await new Session().get("/api/towns");
    assert.equal(res.status, 200);
    assert.ok(res.json.length >= 169);
    for (const town of res.json) {
      assert.equal(typeof town.verification.verified, "boolean");
      assert.equal("coverageEvidence" in town, false);
    }
  });

  test("towns listed by health district carry the same verification block and no internal fields", async () => {
    const town = await firstTown();
    const res = await new Session().get(`/api/health-districts/${town.healthDistrictId}/towns`);
    assert.equal(res.status, 200);
    assert.ok(res.json.length > 0);
    for (const t of res.json) {
      assert.equal(typeof t.verification.verified, "boolean");
      assert.equal(typeof t.placeholderData, "boolean");
      for (const hidden of ["coverageEvidence", "coverageNotes", "coverageSourceUrls", "coverageAttempts", "coverageConfidence"]) {
        assert.ok(!(hidden in t), `${hidden} must not be public`);
      }
    }
  });

  test("uploaded-file route cannot be used to read server files", async () => {
    for (const path of ["/api/uploads/..%2fpackage.json", "/api/uploads/..%2f..%2fetc%2fpasswd", "/api/uploads/%2e%2e%2f.replit", "/api/uploads/package.json"]) {
      const res = await fetch(BASE_URL + path);
      assert.equal(res.status, 404, path);
      assert.doesNotMatch(await res.text(), /permit-pilot|root:/);
    }
  });

  test("inbound email webhook is closed without its secret", async () => {
    const form = new FormData();
    form.set("from", "someone@example.com");
    form.set("subject", "hello");
    form.set("text", "hello");
    const res = await fetch(BASE_URL + "/api/email/inbound", { method: "POST", body: form });
    assert.equal(res.status, 404);
  });

  test("billing webhook refuses unsigned calls", async () => {
    const res = await new Session().post("/api/billing/webhook", { type: "checkout.session.completed" });
    assert.equal(res.status, 400);
  });

  test("switched-off features do not answer", async () => {
    const config = (await new Session().get("/api/config")).json.features;
    if (!config.directory) {
      assert.equal((await new Session().get("/api/directory")).status, 404);
      assert.equal((await new Session().get("/api/map-pins")).status, 404);
      assert.equal((await new Session().post("/api/reviews", { publicProfileId: "x", rating: 5 })).status, 404);
    }
    if (!config.badges) assert.equal((await new Session().get("/api/leaderboard")).status, 404);
    if (!config.badges) {
      const { session } = await newUser("badge");
      assert.equal((await session.get("/api/badges")).status, 404);
    }
    if (!config.billing) {
      const { session } = await newUser("bill");
      assert.equal((await session.post("/api/billing/checkout")).status, 404);
      assert.equal((await session.get("/api/billing/status")).status, 404);
      const publicPrice = await new Session().get("/api/billing/config");
      assert.equal(publicPrice.status, 404, "no price is published while nothing is charged");
    }
    if (!config.directory) {
      const { session } = await newUser("upl");
      const form = new FormData();
      form.append("file", new Blob(["x"], { type: "image/png" }), "x.png");
      const res = await fetch(BASE_URL + "/api/upload", { method: "POST", body: form, headers: { Cookie: (session as any).cookieHeader() } });
      assert.equal(res.status, 404, "photo upload is closed with the directory");
    }
  });
});

describe("vehicles", () => {
  test("create, list, update, delete own vehicle", async () => {
    const { session } = await newUser("veh");
    const bad = await session.post("/api/profiles", { vehicleName: "No type" });
    assert.equal(bad.status, 400);

    const created = await session.post("/api/profiles", { vehicleType: "truck", vehicleName: "Taco One", userId: "someone-else" });
    assert.equal(created.status, 201);
    const me = await session.get("/api/auth/user");
    assert.equal(created.json.userId, me.json.id, "userId from the body is ignored");

    const list = await session.get("/api/profiles");
    assert.equal(list.json.length, 1);

    const updated = await session.patch(`/api/profiles/${created.json.id}`, { vehicleName: "Taco Two", vinPlate: "AB-1234", userId: "attacker" });
    assert.equal(updated.status, 200, "saving vehicle details works (this used to return 500)");
    assert.equal(updated.json.vehicleName, "Taco Two");
    assert.equal(updated.json.userId, me.json.id);

    assert.equal((await session.del(`/api/profiles/${created.json.id}`)).status, 204);
    assert.equal((await session.get("/api/profiles")).json.length, 0);
  });

  test("document features are closed on the server while they are switched off", async () => {
    const features = (await new Session().get("/api/config")).json.features;
    if (features.autofill) return;
    const { session } = await newUser("docs");
    const vehicle = (await session.post("/api/profiles", { vehicleType: "truck", vehicleName: "Doc Truck" })).json;
    const town = await firstTown();
    const permit = (await session.post("/api/permits", { profileId: vehicle.id, townId: town.id, permitType: "yearly" })).json;

    // A stored document or "read from a document" data cannot be slipped into a vehicle.
    const doc = { name: "coi.pdf", folder: "coi", url: "data:application/pdf;base64,JVBERi0=" };
    const patched = await session.patch(`/api/profiles/${vehicle.id}`, {
      vehicleName: "Doc Truck 2",
      uploadsJson: { documents: [doc] },
      extractedData: { a: 1 },
      userOverrides: { b: 2 },
      operationsData: { c: 3 },
    });
    assert.equal(patched.status, 200);
    assert.equal(patched.json.vehicleName, "Doc Truck 2");
    for (const field of ["uploadsJson", "extractedData", "userOverrides", "operationsData"]) {
      assert.equal(patched.json[field], null, `${field} must not be stored`);
    }
    const big = await session.patch(`/api/profiles/${vehicle.id}`, { vehicleName: "x", vinPlate: "y".repeat(300_000) });
    assert.equal(big.status, 413, "large uploads are not accepted on the vehicle route");

    const closed: Array<[string, string, unknown?]> = [
      ["POST", `/api/profiles/${vehicle.id}/sync-vault`, {}],
      ["POST", `/api/profiles/${vehicle.id}/parse-past-permit`, { pdfBase64: "JVBERi0=" }],
      ["POST", `/api/profiles/${vehicle.id}/parse-all-documents`, {}],
      ["POST", `/api/profiles/${vehicle.id}/parse-document/0`, {}],
      ["PATCH", `/api/profiles/${vehicle.id}/parsed-data/edit`, { category: "contact_info", field: "phone", value: "1" }],
      ["PATCH", `/api/profiles/${vehicle.id}/parsed-data/verify`, {}],
      ["DELETE", `/api/profiles/${vehicle.id}/documents/0`],
      ["PATCH", `/api/profiles/${vehicle.id}/documents/0/category`, { category: "coi" }],
      ["POST", `/api/profiles/${vehicle.id}/generate-packet`, { templateId: "x" }],
      ["GET", "/api/vault"],
      ["POST", `/api/vault/sync/${vehicle.id}`, {}],
      ["PATCH", "/api/vault/field", { field: "phone", value: "203-555-0100" }],
      ["GET", "/api/suppliers"],
      ["POST", "/api/suppliers", { supplierName: "Corner Market" }],
      ["GET", "/api/pdf-templates"],
      ["GET", `/api/validation/requirements?permitType=yearly&townId=${town.id}`],
      ["GET", `/api/portal-mappings/${town.id}`],
      ["GET", `/api/permits/${permit.id}/validate`],
      ["GET", `/api/permits/${permit.id}/download`],
      ["POST", `/api/permits/generate/${permit.id}`, {}],
      ["GET", `/api/towns/${town.id}/forms`],
      ["POST", `/api/towns/${town.id}/forms/x/generate`, {}],
      ["POST", `/api/towns/${town.id}/forms/x/analyze-questions`, {}],
      ["POST", `/api/towns/${town.id}/forms/x/portal-submit`, {}],
      ["GET", `/api/towns/${town.id}/forms/x/portal-info`],
      ["POST", "/api/town-requests", { townName: "Faketown", state: "CT", county: "X" }],
      ["POST", "/api/documents/parse-gemini", {}],
      ["GET", "/api/portal-credentials"],
      ["GET", "/api/submissions"],
    ];
    for (const [method, path, body] of closed) {
      const res = await session.request(method, path, body);
      assert.equal(res.status, 404, `${method} ${path} answered ${res.status}`);
      assert.doesNotMatch(res.text, /29\.99|API_KEY|Pro is required/, `${method} ${path} leaks internal wording`);
    }
    // The town list itself still works.
    assert.equal((await session.get(`/api/towns/${town.id}`)).status, 200);
  });

  test("another user cannot read, change or delete my vehicle", async () => {
    const a = await newUser("owner");
    const b = await newUser("other");
    const vehicle = (await a.session.post("/api/profiles", { vehicleType: "trailer", vehicleName: "Mine" })).json;

    const attempts = [
      await b.session.get(`/api/profiles/${vehicle.id}`),
      await b.session.patch(`/api/profiles/${vehicle.id}`, { vehicleName: "Taken" }),
      await b.session.del(`/api/profiles/${vehicle.id}`),
      await b.session.del(`/api/profiles/${vehicle.id}/documents/0`),
      await b.session.patch(`/api/profiles/${vehicle.id}/documents/0/category`, { category: "menu" }),
      await b.session.post(`/api/profiles/${vehicle.id}/sync-vault`),
      await b.session.post(`/api/profiles/${vehicle.id}/parse-all-documents`),
      await b.session.post(`/api/profiles/${vehicle.id}/parse-document/0`),
      await b.session.post(`/api/profiles/${vehicle.id}/parse-past-permit`, { pdfBase64: "AAAA" }),
      await b.session.patch(`/api/profiles/${vehicle.id}/parsed-data/verify`, { category: "contact_info", field: "phone", verified: true }),
      await b.session.patch(`/api/profiles/${vehicle.id}/parsed-data/edit`, { category: "contact_info", field: "phone", value: "1" }),
      await b.session.post(`/api/profiles/${vehicle.id}/generate-packet`, { templateId: "x" }),
      await b.session.get(`/api/vault?profileId=${vehicle.id}`),
    ];
    for (const res of attempts) assert.ok([403, 404].includes(res.status), `expected refusal, got ${res.status}`);

    const still = await a.session.get(`/api/profiles/${vehicle.id}`);
    assert.equal(still.status, 200);
    assert.equal(still.json.vehicleName, "Mine");
  });
});

describe("permits", () => {
  test("full life of a permit: create, checklist, sent, approved with expiry, delete", async () => {
    const { session, id: userId } = await newUser("permit");
    const town = await firstTown();
    const vehicle = (await session.post("/api/profiles", { vehicleType: "truck", vehicleName: "Permit Truck" })).json;

    assert.equal((await session.post("/api/permits", { permitType: "yearly" })).status, 400, "town is required");
    assert.equal((await session.post("/api/permits", { permitType: "weekly", townId: town.id })).status, 400);

    const created = await session.post("/api/permits", { permitType: "yearly", townId: town.id, profileId: vehicle.id, userId: "attacker" });
    assert.equal(created.status, 201);
    const permit = created.json;
    assert.equal(permit.userId, userId);
    assert.equal(permit.status, "draft");
    assert.equal(permit.appliedDate, null, "a new permit is not marked as applied");

    const checked = await session.patch(`/api/permits/${permit.id}`, { checklistProgress: { coi: true, menuRequired: true } });
    assert.equal(checked.status, 200);
    assert.deepEqual(checked.json.checklistProgress, { coi: true, menuRequired: true });

    const sent = await session.patch(`/api/permits/${permit.id}`, { status: "pending", appliedDate: "2026-12-01" });
    assert.equal(sent.json.status, "pending");
    assert.ok(sent.json.appliedDate.startsWith("2026-12-01"));

    const approved = await session.patch(`/api/permits/${permit.id}`, { status: "approved", expiryDate: "2027-12-31", userId: "attacker" });
    assert.equal(approved.json.status, "approved");
    assert.ok(approved.json.expiryDate.startsWith("2027-12-31"));
    assert.equal(approved.json.userId, userId, "owner cannot be changed");

    assert.equal((await session.patch(`/api/permits/${permit.id}`, { status: "made-up" })).status, 400);
    assert.equal((await session.patch(`/api/permits/${permit.id}`, { expiryDate: "not a date" })).status, 400);

    const blockedDelete = await session.del(`/api/profiles/${vehicle.id}`);
    assert.equal(blockedDelete.status, 409, "vehicle with permits is not silently removed");

    assert.equal((await session.get("/api/permits")).json.length, 1);
    assert.equal((await session.del(`/api/permits/${permit.id}`)).status, 204);
    assert.equal((await session.get("/api/permits")).json.length, 0);
    assert.equal((await session.del(`/api/profiles/${vehicle.id}`)).status, 204);
  });

  test("dates with an impossible year are refused, real dates are stored as that calendar day", async () => {
    const { session } = await newUser("dates");
    const vehicle = (await session.post("/api/profiles", { vehicleType: "truck", vehicleName: "Date Truck" })).json;
    const town = await firstTown();
    const permit = (await session.post("/api/permits", { profileId: vehicle.id, townId: town.id, permitType: "yearly", status: "approved" })).json;
    for (const expiryDate of ["0002-03-15", "0202-03-15", "20288-03-15", "1999-12-31", "not a date"]) {
      const res = await session.patch(`/api/permits/${permit.id}`, { expiryDate });
      assert.equal(res.status, 400, `${expiryDate} must be refused`);
    }
    const ok = await session.patch(`/api/permits/${permit.id}`, { expiryDate: "2028-02-29" });
    assert.equal(ok.json.expiryDate, "2028-02-29T00:00:00.000Z");
    assert.equal((await session.get(`/api/permits/${permit.id}`)).json.expiryDate, "2028-02-29T00:00:00.000Z");
    const cleared = await session.patch(`/api/permits/${permit.id}`, { expiryDate: null });
    assert.equal(cleared.json.expiryDate, null);
    const created = await session.post("/api/permits", { profileId: vehicle.id, townId: town.id, permitType: "temporary", eventDate: "0020-01-01" });
    assert.equal(created.status, 400);
  });

  test("another user's permit looks exactly like one that does not exist", async () => {
    const a = await newUser("pa");
    const b = await newUser("pb");
    const vehicle = (await a.session.post("/api/profiles", { vehicleType: "truck", vehicleName: "Mine" })).json;
    const town = await firstTown();
    const permit = (await a.session.post("/api/permits", { profileId: vehicle.id, townId: town.id, permitType: "yearly" })).json;
    for (const [method, body] of [["GET", undefined], ["PATCH", { notes: "x" }], ["DELETE", undefined]] as const) {
      const theirs = await b.session.request(method, `/api/permits/${permit.id}`, body);
      const missing = await b.session.request(method, "/api/permits/00000000-0000-0000-0000-000000000000", body);
      assert.equal(theirs.status, 404);
      assert.deepEqual(theirs.json, missing.json, "no way to tell that the permit exists");
    }
    assert.equal((await a.session.get(`/api/permits/${permit.id}`)).status, 200, "the owner still has it");
  });

  test("another user cannot read, change, download or delete my permit, or use my vehicle", async () => {
    const a = await newUser("pa");
    const b = await newUser("pb");
    const town = await firstTown();
    const vehicle = (await a.session.post("/api/profiles", { vehicleType: "truck", vehicleName: "A" })).json;
    const permit = (await a.session.post("/api/permits", { permitType: "temporary", townId: town.id, profileId: vehicle.id })).json;

    for (const res of [
      await b.session.get(`/api/permits/${permit.id}`),
      await b.session.patch(`/api/permits/${permit.id}`, { status: "approved" }),
      await b.session.del(`/api/permits/${permit.id}`),
      await b.session.get(`/api/permits/${permit.id}/validate`),
      await b.session.get(`/api/permits/${permit.id}/download`),
      await b.session.post("/api/permits", { permitType: "yearly", townId: town.id, profileId: vehicle.id }),
    ]) {
      assert.ok([403, 404].includes(res.status), `expected refusal, got ${res.status}`);
    }
    assert.equal((await b.session.get("/api/permits")).json.length, 0);
    assert.equal((await a.session.get(`/api/permits/${permit.id}`)).json.status, "draft");
  });
});

describe("admin", () => {
  test("ordinary users are refused on every admin route", async () => {
    const { session } = await newUser("notadmin");
    const town = await firstTown();
    const calls: Array<[string, string, unknown?]> = [
      ["GET", "/api/admin/users"], ["GET", "/api/admin/configs"], ["POST", "/api/admin/configs", { key: "pro_price", value: "0" }],
      ["PATCH", `/api/admin/towns/${town.id}`, { townName: "Hacked" }], ["DELETE", `/api/admin/towns/${town.id}`],
      ["POST", "/api/admin/towns", { state: "CT", county: "X", townName: "X" }],
      ["GET", "/api/admin/forms"], ["GET", "/api/admin/reviews"], ["GET", "/api/admin/claim-requests"],
      ["GET", "/api/admin/town-requests"], ["POST", "/api/admin/outreach"], ["POST", "/api/admin/discover-trucks"],
      ["POST", "/api/admin/enrich-trucks"], ["POST", "/api/admin/import-trucks", {}], ["GET", "/api/admin/orchestrator/logs"],
      ["POST", "/api/admin/town-coverage/run-sync"], ["PATCH", "/api/admin/users/x/role", { role: "owner" }],
      ["PATCH", "/api/admin/users/x/subscription", { subscriptionStatus: "active" }],
      ["POST", `/api/towns/${town.id}/discover-forms`], ["GET", "/api/admin/vault-debug/x"],
    ];
    for (const [method, path, body] of calls) {
      const res = await session.request(method, path, body);
      // Staff routes say 403; a staff route that also belongs to a switched-off feature says 404.
      const expected = path.startsWith("/api/admin/") ? [403] : [403, 404];
      assert.ok(expected.includes(res.status), `${method} ${path} answered ${res.status}`);
    }
    assert.equal((await session.get("/api/me/role")).json.role, "user");
  });

  test("owner (email sign-in) can open the admin data and record a town's official source", async () => {
    const owner = await ownerSession();
    assert.equal((await owner.get("/api/me/role")).json.role, "owner");
    const users = await owner.get("/api/admin/users");
    assert.equal(users.status, 200, "admin works for email sign-in (this used to return 401)");
    assert.ok(users.json.every((u: any) => !("passwordHash" in u)));

    const towns = (await owner.get("/api/towns")).json;
    const town = towns.find((t: any) => t.townName === "Andover");
    assert.equal(town.verification.verified, false);

    const badLink = await owner.patch(`/api/admin/towns/${town.id}`, { officialSourceUrl: "javascript:alert(1)", officialSourceCheckedAt: "2026-12-01" });
    assert.equal(badLink.status, 400);

    const saved = await owner.patch(`/api/admin/towns/${town.id}`, {
      officialSourceUrl: "https://example.org/test-source", officialSourceCheckedAt: "2026-12-01", officialSourceNote: "automated test",
    });
    assert.equal(saved.status, 200);
    assert.equal(saved.json.verification.verified, true);
    assert.equal(saved.json.verification.sourceUrl, "https://example.org/test-source");

    // put it back so the town shows as unverified again
    const cleared = await owner.patch(`/api/admin/towns/${town.id}`, { officialSourceUrl: null, officialSourceCheckedAt: null, officialSourceNote: null });
    assert.equal(cleared.json.verification.verified, false);
  });
});
