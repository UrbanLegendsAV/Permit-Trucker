// Tests that need their own server: upgrading an older install, and host settings.
// Run by script/run-tests.sh after the main API tests, against STARTUP_DATABASE_URL.
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import bcrypt from "bcrypt";
import { DB_URL, call, resetDatabase, runToExit, sql, startServer } from "./server";

const OLD_STAFF_PASSWORD = "old staff password 2025";
const OLD_USER_PASSWORD = "old user password";
const NEW_OWNER_PASSWORD = "a brand new owner password";

before(() => {
  assert.ok(DB_URL, "STARTUP_DATABASE_URL must name a scratch database (it is wiped)");
});

describe("upgrading an older install", () => {
  let townId = "";

  before(async () => {
    resetDatabase();
    // First start fills in towns. Then wind the database back to how an older install
    // looks: no reset-token table, no official-source columns, no upgrade marker, a staff
    // account whose password was set by the old code, an ordinary user with a truck and
    // a permit, and an account from the older sign-in with capitals in its email.
    const first = await startServer();
    await first.stop();
    townId = sql("SELECT id FROM towns WHERE town_name = 'Danbury' LIMIT 1");
    const staffHash = await bcrypt.hash(OLD_STAFF_PASSWORD, 10);
    const userHash = await bcrypt.hash(OLD_USER_PASSWORD, 10);
    sql(`
      DELETE FROM configs WHERE key = 'staff_passwords_renewed_v1';
      DROP TABLE password_reset_tokens;
      ALTER TABLE towns DROP COLUMN official_source_url, DROP COLUMN official_source_checked_at, DROP COLUMN official_source_note;
      ALTER TABLE users DROP COLUMN IF EXISTS dismissed_tools;
      INSERT INTO users (id, email, role, password_hash, auth_provider) VALUES
        ('old-owner', 'old.owner@example.com', 'owner', '${staffHash}', 'email'),
        ('old-admin', 'old.admin@example.com', 'admin', '${staffHash}', 'email'),
        ('old-user', 'old.user@example.com', 'user', '${userHash}', 'email'),
        ('41234567', 'Mixed.Case@Example.com', 'user', NULL, 'replit');
      INSERT INTO profiles (id, user_id, vehicle_type, vehicle_name) VALUES ('old-truck', 'old-user', 'truck', 'Old Truck');
      INSERT INTO permits (id, user_id, profile_id, town_id, permit_type, status, expiry_date, checklist_progress)
        VALUES ('old-permit', 'old-user', 'old-truck', '${townId}', 'yearly', 'approved', '2031-03-01 00:00:00', '{"coi": true}');
      INSERT INTO sessions (sid, sess, expire) VALUES ('old-owner-session', '{"cookie":{},"userId":"old-owner"}', NOW() + interval '1 day');
    `);
  });

  test("old staff passwords stop working, ordinary accounts and their data are kept", async () => {
    const server = await startServer({ OWNER_EMAIL: "old.owner@example.com", OWNER_PASSWORD: NEW_OWNER_PASSWORD });
    try {
      const login = (email: string, password: string) => call(server.base, "POST", "/api/auth/login", { email, password });

      assert.equal((await login("old.owner@example.com", OLD_STAFF_PASSWORD)).status, 401, "old owner password must be refused");
      assert.equal((await login("old.admin@example.com", OLD_STAFF_PASSWORD)).status, 401, "old admin password must be refused");
      assert.equal(sql("SELECT count(*) FROM sessions WHERE sid = 'old-owner-session'"), "0", "old staff sessions are ended");
      const owner = await login("old.owner@example.com", NEW_OWNER_PASSWORD);
      assert.equal(owner.status, 200, "the owner signs in with OWNER_PASSWORD");
      assert.equal(owner.json.user.role, "owner");

      const user = await login("old.user@example.com", OLD_USER_PASSWORD);
      assert.equal(user.status, 200, "ordinary users keep their password");
      const vehicles = await call(server.base, "GET", "/api/profiles", undefined, {}, user.sessionCookie);
      assert.deepEqual(vehicles.json.map((v: any) => v.vehicleName), ["Old Truck"]);
      const permits = await call(server.base, "GET", "/api/permits", undefined, {}, user.sessionCookie);
      assert.equal(permits.json.length, 1);
      assert.equal(permits.json[0].expiryDate, "2031-03-01T00:00:00.000Z");
      assert.deepEqual(permits.json[0].checklistProgress, { coi: true });
      const saved = await call(server.base, "PATCH", "/api/permits/old-permit", { notes: "still editable" }, {}, user.sessionCookie);
      assert.equal(saved.status, 200);

      const again = await call(server.base, "POST", "/api/auth/register", { email: "mixed.case@example.com", password: "another password 1" });
      assert.equal(again.status, 400, "an email that differs only by capitals cannot be registered twice");
      assert.equal(sql("SELECT count(*) FROM users"), "4", "no account was added or removed");
      assert.equal(sql("SELECT count(*) FROM towns WHERE id = '" + townId + "'"), "1");
    } finally {
      await server.stop();
    }
  });

  test("the step runs once: a password chosen after the upgrade survives the next restart", async () => {
    const chosen = await bcrypt.hash("chosen after the upgrade", 10);
    sql(`UPDATE users SET password_hash = '${chosen}' WHERE id IN ('old-owner', 'old-admin')`);
    const before = sql("SELECT count(*) FROM towns") + "/" + sql("SELECT count(*) FROM permits") + "/" + sql("SELECT count(*) FROM profiles");
    const server = await startServer({ OWNER_EMAIL: "old.owner@example.com", OWNER_PASSWORD: NEW_OWNER_PASSWORD });
    try {
      for (const email of ["old.owner@example.com", "old.admin@example.com"]) {
        const res = await call(server.base, "POST", "/api/auth/login", { email, password: "chosen after the upgrade" });
        assert.equal(res.status, 200, `${email} keeps the password chosen after the upgrade`);
      }
      const after = sql("SELECT count(*) FROM towns") + "/" + sql("SELECT count(*) FROM permits") + "/" + sql("SELECT count(*) FROM profiles");
      assert.equal(after, before, "restarting changes no row counts");
    } finally {
      await server.stop();
    }
  });
});

describe("host settings", () => {
  before(() => resetDatabase());

  test("an address listed as staff cannot be claimed through sign-up", async () => {
    const settings = { OWNER_EMAIL: "Boss@Example.com", ADMIN_EMAILS: "helper@example.com, Second@Example.com" };
    let server = await startServer(settings); // OWNER_PASSWORD missing: owner account is not made
    try {
      for (const email of ["boss@example.com", "helper@example.com", "SECOND@example.com"]) {
        const res = await call(server.base, "POST", "/api/auth/register", { email, password: "a perfectly fine password" });
        assert.equal(res.status, 400, `${email} must be refused`);
        assert.match(res.json.message, /already exists/, "same answer as a taken address");
      }
      const normal = await call(server.base, "POST", "/api/auth/register", { email: "someone@example.com", password: "a perfectly fine password" });
      assert.equal(normal.status, 201);
    } finally {
      await server.stop();
    }
    server = await startServer(settings);
    try {
      assert.equal(sql("SELECT count(*) FROM users WHERE role <> 'user'"), "0", "nobody was promoted at restart");
    } finally {
      await server.stop();
    }
  });

  test("with TRUST_PROXY=0 a made-up X-Forwarded-For header does not dodge the sign-in limit", async () => {
    const server = await startServer({ TRUST_PROXY: "0", AUTH_LOGIN_MAX_ATTEMPTS: "3", AUTH_LOGIN_MAX_PER_ACCOUNT: "1000" });
    try {
      const codes: number[] = [];
      for (let i = 0; i < 6; i++) {
        const res = await call(server.base, "POST", "/api/auth/login", { email: `nobody${i}@example.com`, password: "wrong" }, { "X-Forwarded-For": `203.0.113.${i}` });
        codes.push(res.status);
      }
      assert.deepEqual(codes, [401, 401, 401, 429, 429, 429]);
      const evil = await call(server.base, "POST", "/api/auth/logout", {}, { Origin: "https://evil.example", "X-Forwarded-Host": "evil.example" });
      assert.equal(evil.status, 403, "a forwarded host is not believed without a proxy");
    } finally {
      await server.stop();
    }
  });

  test("wrong passwords for one account are paused even when they come from many addresses", async () => {
    const server = await startServer({ AUTH_LOGIN_MAX_ATTEMPTS: "1000", AUTH_LOGIN_MAX_PER_ACCOUNT: "4" });
    try {
      const email = "target@example.com";
      const password = "the right password 1";
      assert.equal((await call(server.base, "POST", "/api/auth/register", { email, password })).status, 201);
      const codes: number[] = [];
      for (let i = 0; i < 6; i++) {
        codes.push((await call(server.base, "POST", "/api/auth/login", { email, password: "wrong" }, { "X-Forwarded-For": `198.51.100.${i}` })).status);
      }
      assert.deepEqual(codes, [401, 401, 401, 401, 429, 429]);
      const other = await call(server.base, "POST", "/api/auth/login", { email: "someone.else@example.com", password: "wrong" });
      assert.equal(other.status, 401, "other accounts are not affected");
    } finally {
      await server.stop();
    }
  });

  test("production cookies are Secure and plain http gets no cookie unless the test switch is on", async () => {
    const server = await startServer({ ALLOW_INSECURE_COOKIES: undefined });
    try {
      const body = { email: "cookie@example.com", password: "a perfectly fine password" };
      const plain = await call(server.base, "POST", "/api/auth/register", body);
      assert.equal(plain.sessionCookie, undefined, "no session cookie over plain http");
      const https = await call(server.base, "POST", "/api/auth/login", body, { "X-Forwarded-Proto": "https" });
      assert.match(https.setCookie.join(";"), /Secure/);
      assert.match(https.setCookie.join(";"), /HttpOnly/);
      const page = await fetch(server.base + "/");
      assert.ok(page.headers.get("strict-transport-security"), "HSTS is sent");
    } finally {
      await server.stop();
    }
  });

  test("test-only switches are ignored on an https site, and reset email is off without APP_BASE_URL", async () => {
    const outbox = `/tmp/permitpilot-startup-outbox-${process.pid}.jsonl`;
    let server = await startServer({ APP_BASE_URL: "https://permits.example", ALLOW_INSECURE_COOKIES: "1", EMAIL_OUTBOX_FILE: outbox });
    try {
      assert.match(server.log(), /ALLOW_INSECURE_COOKIES=1 is IGNORED/);
      assert.match(server.log(), /EMAIL_OUTBOX_FILE is IGNORED/);
      const body = { email: "switch@example.com", password: "a perfectly fine password" };
      const plain = await call(server.base, "POST", "/api/auth/register", body);
      assert.equal(plain.sessionCookie, undefined, "cookies stay Secure, so none is set over plain http");
      const https = await call(server.base, "POST", "/api/auth/login", body, { "X-Forwarded-Proto": "https" });
      assert.match(https.setCookie.join(";"), /Secure/);
      assert.ok((await fetch(server.base + "/")).headers.get("strict-transport-security"));
      const forgot = await call(server.base, "POST", "/api/auth/forgot-password", { email: body.email });
      assert.equal(forgot.status, 503, "the outbox file is not used, and no mail service is set");
      assert.equal(fs.existsSync(outbox), false, "nothing was written to the outbox file");
    } finally {
      await server.stop();
    }
    server = await startServer({ SENDGRID_API_KEY: "placeholder-not-a-key", EMAIL_FROM: "noreply@example.com", APP_BASE_URL: undefined });
    try {
      const options = await call(server.base, "GET", "/api/auth/options");
      assert.equal(options.json.passwordResetByEmail, false, "no reset emails without the site's public address");
    } finally {
      await server.stop();
    }
  });

  test("production refuses to start without SESSION_SECRET", async () => {
    const missing = await runToExit({ SESSION_SECRET: undefined });
    assert.equal(missing.code, 1);
    assert.match(missing.output, /SESSION_SECRET/);
    const short = await runToExit({ SESSION_SECRET: "short" });
    assert.equal(short.code, 1);
  });
});
