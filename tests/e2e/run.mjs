// Phone-size browser tests. Run through script/run-tests.sh, which starts the
// production build and sets TEST_BASE_URL, OWNER_EMAIL, OWNER_PASSWORD and
// EMAIL_OUTBOX_FILE. Set SHOT_DIR to save screenshots of the key screens.
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";

const BASE = process.env.TEST_BASE_URL || "http://localhost:5099";
const SHOT_DIR = process.env.SHOT_DIR || "";
const PASSWORD = "Sunny-Taco-Lane-42";
const NEW_PASSWORD = "Rainy-Bagel-Road-77";
const stamp = Date.now();
const userEmail = `e2e.${stamp}@example.com`;

const results = [];
const axeFindings = [];
let browser;
let context;
let page;

function check(condition, message) {
  if (!condition) throw new Error(message);
}

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ok    ${name}`);
  } catch (error) {
    results.push({ name, ok: false });
    console.log(`  FAIL  ${name}\n        ${String(error.message).split("\n")[0]}`);
    if (SHOT_DIR) await page.screenshot({ path: path.join(SHOT_DIR, `FAIL-${results.length}.png`) }).catch(() => {});
  }
}

const tid = (id) => page.getByTestId(id);
const go = (url) => page.goto(BASE + url, { waitUntil: "networkidle" });
const settle = () => page.waitForLoadState("networkidle");

async function shot(name) {
  if (!SHOT_DIR) return;
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(SHOT_DIR, `${name}.png`), fullPage: true });
}

/** Screen-wide checks: accessibility, tap target size, no sideways scrolling. */
async function audit(label) {
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).analyze();
  const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  axeFindings.push({ label, serious: bad.length, other: axe.violations.length - bad.length, ids: axe.violations.map((v) => `${v.id}(${v.impact})`) });
  check(bad.length === 0, `${label}: accessibility problems: ${bad.map((v) => `${v.id} x${v.nodes.length} ${v.nodes[0]?.target}`).join("; ")}`);

  const layout = await page.evaluate(() => {
    const small = [];
    for (const el of document.querySelectorAll("a[href], button, input:not([type=hidden]), select, textarea, label:has(input)")) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || el.closest(".sr-only") || el.classList.contains("sr-only")) continue;
      // An input inside a larger label is tapped through its label.
      if (el.matches("input") && el.closest("label")) continue;
      // Links inside a sentence are exempt from the size rule (WCAG 2.5.8 inline exception).
      if (el.matches("a") && style.display === "inline") continue;
      if (rect.height < 44 || rect.width < 44) small.push(`${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30)}" ${Math.round(rect.width)}x${Math.round(rect.height)}`);
    }
    return { small, sideways: document.documentElement.scrollWidth > window.innerWidth + 1 };
  });
  check(!layout.sideways, `${label}: page scrolls sideways on a phone`);
  check(layout.small.length === 0, `${label}: tap targets under 44px: ${layout.small.join("; ")}`);
}

async function signIn(email, password) {
  await go("/auth");
  await tid("input-email").fill(email);
  await tid("input-password").fill(password);
  await tid("button-submit-auth").click();
  await page.waitForURL((url) => !url.pathname.startsWith("/auth"));
  await settle();
}

async function signOut() {
  await go("/account");
  await tid("button-sign-out").click();
  await tid("button-get-started").waitFor();
}

async function nextStepText() {
  await go("/");
  return (await tid("text-next-step").textContent()) ?? "";
}

function isoDaysFromNow(days) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

async function main() {
  if (SHOT_DIR) fs.mkdirSync(SHOT_DIR, { recursive: true });
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  page = await context.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  console.log("Signed out");
  await test("landing page explains the product and carries the guidance notice", async () => {
    await go("/");
    await page.getByRole("heading", { level: 1, name: "Keep track of your food truck permits" }).waitFor();
    check((await tid("text-disclaimer").textContent()).includes("confirm with your town"), "guidance notice missing");
    const html = await page.content();
    for (const word of ["Directory", "Badges", "Leaderboard", "Pro plan", "$29"]) check(!html.includes(word), `landing mentions hidden feature: ${word}`);
    await audit("landing");
    await shot("01-landing");
  });

  await test("signed-out visitor is sent to sign in, then back to the page they wanted", async () => {
    await go("/permits");
    check(page.url().includes("/auth?next=%2Fpermits"), `expected sign-in redirect, got ${page.url()}`);
  });

  await test("unknown address shows a plain not-found page", async () => {
    await go("/no-such-page");
    await tid("text-not-found").waitFor();
    await audit("not found");
    await shot("02-not-found");
  });

  await test("switched-off features are not reachable", async () => {
    for (const url of ["/directory", "/badges", "/spots", "/discover", "/claim/some-truck", "/admin/test-parsing"]) {
      await go(url);
      await page.waitForFunction(() => document.querySelector('[data-testid="text-not-found"]') || location.pathname === "/auth");
      check((await tid("text-not-found").count()) === 1, `${url} should show not found`);
    }
  });

  await test("privacy policy and terms pages exist", async () => {
    await go("/privacy");
    await page.getByRole("heading", { level: 1, name: "Privacy Policy" }).waitFor();
    await audit("privacy");
    await go("/terms");
    await page.getByRole("heading", { level: 1, name: "Terms" }).waitFor();
    await page.getByText("It is not legal advice.").waitFor();
    await audit("terms");
    await shot("03-terms");
  });

  console.log("Sign up and first run");
  await test("sign-up form shows clear errors", async () => {
    await go("/auth?mode=register");
    await tid("button-submit-auth").click();
    check((await tid("text-form-error").textContent()).includes("email"), "no email error");
    await tid("input-email").fill(userEmail);
    await tid("input-password").fill("short");
    await tid("button-submit-auth").click();
    check((await tid("text-form-error").textContent()).includes("at least 8"), "no short-password error");
    await audit("sign up");
    await shot("04-sign-up");
  });

  await test("a new person can create an account", async () => {
    await tid("input-first-name").fill("Sam");
    await tid("input-password").fill(PASSWORD);
    await tid("button-submit-auth").click();
    await tid("card-next-step").waitFor();
    check((await tid("text-next-step").textContent()).includes("Tell us about your truck or trailer"), "wrong first step");
    check((await tid("text-greeting").textContent()).includes("Hi Sam."), "greeting missing name");
    await audit("home, new account");
    await shot("05-home-new-account");
  });

  await test("bottom tabs are Home, Permits, Add and Account only", async () => {
    const labels = await page.locator("nav[aria-label='Main'] a").allTextContents();
    check(labels.join(",") === "Home,Permits,Add,Account", `tabs were ${labels.join(",")}`);
  });

  await test("empty states: no permits yet, and add-a-permit asks for a vehicle first", async () => {
    await go("/permits");
    await page.getByRole("heading", { name: "No permits yet" }).waitFor();
    await audit("permits, empty");
    await shot("06-permits-empty");
    await go("/new-permit");
    await tid("button-add-vehicle-first").waitFor();
  });

  await test("adding a truck: errors, then saved", async () => {
    await go("/");
    await tid("button-next-step").click();
    await tid("button-save-vehicle").click();
    check((await tid("text-form-error").textContent()).includes("Choose food truck or food trailer"), "no type error");
    await tid("option-truck").click();
    await tid("button-save-vehicle").click();
    check((await tid("text-form-error").textContent()).includes("Give it a name"), "no name error");
    await tid("input-vehicle-name").fill("Sam's Tacos");
    await tid("input-menu-type").fill("tacos");
    await audit("add a truck");
    await shot("07-add-truck");
    await tid("button-save-vehicle").click();
    await page.waitForURL("**/new-permit");
    await tid("input-town-search").waitFor();
  });

  console.log("Permits");
  let bethelUrl = "";
  await test("choosing a town: search, no-match message, pick Bethel", async () => {
    await tid("input-town-search").fill("zzzz");
    await page.getByRole("heading", { name: "No town with that name" }).waitFor();
    await tid("input-town-search").fill("beth");
    await tid("town-option-Bethel").waitFor();
    await audit("choose town");
    await shot("08-choose-town");
    await tid("town-option-Bethel").click();
    await tid("town-status-unverified").waitFor();
    check((await tid("town-status-unverified").textContent()).includes("Not yet verified — confirm with the town"), "not-verified note missing");
  });

  await test("choosing the kind of permit: error, then checklist is made", async () => {
    await tid("button-create-permit").click();
    check((await tid("text-form-error").textContent()).includes("Choose the kind of permit"), "no kind error");
    await tid("option-kind-yearly").click();
    await audit("choose kind");
    await shot("09-choose-kind");
    await tid("button-create-permit").click();
    await page.waitForURL("**/permits/*");
    await tid("text-permit-title").waitFor();
    bethelUrl = new URL(page.url()).pathname;
    check((await tid("text-permit-title").textContent()).includes("Bethel: Yearly permit"), "wrong title");
  });

  await test("permit page marks unverified information and never shows it as fact", async () => {
    check((await tid("town-status-unverified").textContent()).includes("Not yet verified — confirm with the town"), "note missing");
    check((await tid("text-checklist-caveat").textContent()).includes("has not been checked"), "checklist caveat missing");
    check((await tid("text-fee").textContent()).includes("unconfirmed"), "fee not labelled unconfirmed");
    check((await tid("link-official-source").count()) === 0, "source link shown without a source");
    check((await tid("status-pill").textContent()).includes("Not sent yet"), "new permit should be not sent");
    await audit("permit page");
    await shot("10-permit-checklist");
  });

  let total = 0;
  await test("ticking the checklist updates progress and is saved", async () => {
    const boxes = page.locator("[data-testid^='check-'] input");
    total = await boxes.count();
    check(total >= 3, "checklist too short");
    await boxes.nth(0).check();
    await boxes.nth(1).check();
    await page.getByText(`2 of ${total} done`).waitFor();
    await settle();
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText(`2 of ${total} done`).waitFor();
  });

  await test("home says to finish the paperwork", async () => {
    const text = await nextStepText();
    check(text.includes("Get your paperwork ready for Bethel"), `next step was: ${text}`);
    await page.getByRole("heading", { name: "In progress" }).waitFor();
    await audit("home, in progress");
    await shot("11-home-next-step");
  });

  await test("permits list groups by town with progress and the not-verified note", async () => {
    await go("/permits");
    const group = tid("town-group-Bethel");
    await group.waitFor();
    check((await group.textContent()).includes(`2 of ${total} done`), "town progress missing");
    check((await group.textContent()).includes("Not yet verified — confirm with the town"), "note missing in list");
    await audit("permits list");
    await shot("12-permits-list");
  });

  await test("checklist done: home says to send the application", async () => {
    await go(bethelUrl);
    const boxes = page.locator("[data-testid^='check-'] input");
    for (let i = 2; i < total; i++) await boxes.nth(i).check();
    await page.getByText(`${total} of ${total} done`).waitFor();
    await settle();
    check((await nextStepText()).includes("Send your application to Bethel"), "wrong next step");
  });

  await test("mark as sent: status changes and home says waiting", async () => {
    await go(bethelUrl);
    await tid("button-mark-sent").click();
    await tid("button-mark-approved").waitFor();
    check((await tid("status-pill").textContent()).includes("Sent, waiting to hear back"), "status not sent");
    check((await tid("text-sent-on").textContent()).includes("Sent on"), "sent date missing");
    await shot("13-permit-sent");
    check((await nextStepText()).includes("Waiting to hear back from Bethel"), "wrong next step");
  });

  await test("mark as approved: home asks for the end date", async () => {
    await go(bethelUrl);
    await tid("button-mark-approved").click();
    await tid("input-expiry-date").waitFor();
    check((await tid("status-pill").textContent()).includes("Approved"), "status not approved");
    check((await nextStepText()).includes("Add the end date for your Bethel permit"), "wrong next step");
  });

  await test("end date soon: home says renew and lists it under due soon", async () => {
    await go(bethelUrl);
    await tid("input-expiry-date").fill(isoDaysFromNow(10));
    await tid("text-expiry-status").waitFor();
    check((await tid("text-expiry-status").textContent()).includes("Runs out in 10 days"), "wrong countdown");
    await settle();
    check((await nextStepText()).includes("Renew your Bethel permit"), "wrong next step");
    check((await page.locator("[data-testid^='due-']").first().textContent()).includes("Runs out in 10 days"), "not in due soon");
    await audit("home, due soon");
    await shot("14-home-due-soon");
  });

  await test("end date passed: shown as expired", async () => {
    await go(bethelUrl);
    await tid("input-expiry-date").fill(isoDaysFromNow(-3));
    await page.getByText("Ran out 3 days ago").waitFor();
    await settle();
    await page.reload({ waitUntil: "networkidle" });
    check((await tid("status-pill").textContent()).includes("Expired"), "status not expired");
    check((await nextStepText()).includes("Your Bethel permit has run out"), "wrong next step");
  });

  await test("end date far off: home says all set", async () => {
    await go(bethelUrl);
    await tid("input-expiry-date").fill(isoDaysFromNow(300));
    await page.getByText("Runs out in 300 days").waitFor();
    await settle();
    check((await nextStepText()).includes("You are all set for now"), "wrong next step");
    check((await tid("due-empty").textContent()).includes("Nothing runs out"), "due soon should be empty");
    await shot("15-home-all-set");
  });

  await test("notes are saved", async () => {
    await go(bethelUrl);
    await tid("input-notes").fill("Spoke to the front desk. Bring two copies.");
    await tid("button-save-notes").click();
    await tid("text-notes-saved").waitFor();
    await page.reload({ waitUntil: "networkidle" });
    check((await tid("input-notes").inputValue()).includes("two copies"), "notes lost");
    await shot("16-permit-approved");
  });

  let andoverUrl = "";
  await test("a town with no researched data shows a general list and no fee", async () => {
    await go("/new-permit");
    await tid("input-town-search").fill("Andover");
    await tid("town-option-Andover").click();
    await tid("option-kind-temporary").click();
    await tid("input-event-name").fill("Harvest Fair");
    await tid("input-event-date").fill(isoDaysFromNow(40));
    await tid("button-create-permit").click();
    await page.waitForURL("**/permits/*");
    await tid("text-permit-title").waitFor();
    andoverUrl = new URL(page.url()).pathname;
    check((await tid("text-checklist-caveat").textContent()).includes("general starting list"), "general-list caveat missing");
    check((await tid("text-fee").count()) === 0, "stand-in fee must not be shown");
    check((await page.locator("main").textContent()).includes("Harvest Fair"), "event name missing");
    await shot("17-permit-general-list");
  });

  await test("start a renewal clears the checklist after asking", async () => {
    await go(bethelUrl);
    await tid("button-start-renewal").click();
    await audit("confirm dialog");
    await tid("button-start-renewal-confirm").click();
    await tid("button-mark-sent").waitFor();
    await page.getByText(`0 of ${total} done`).waitFor();
  });

  await test("deleting a permit asks first, then removes it", async () => {
    await go(andoverUrl);
    await tid("button-delete-permit").click();
    await tid("button-delete-permit-confirm").click();
    await page.waitForURL("**/permits");
    await tid("town-group-Bethel").waitFor();
    check((await tid("town-group-Andover").count()) === 0, "deleted permit still listed");
    await go(andoverUrl);
    await page.getByRole("heading", { name: "We could not find that permit" }).waitFor();
  });

  await test("a server failure shows a plain message with a retry button", async () => {
    await page.route("**/api/permits", (route) => route.fulfill({ status: 500, contentType: "application/json", body: '{"message":"db exploded: stack trace"}' }));
    await go("/permits");
    const text = await tid("state-error").textContent();
    check(text.includes("Something went wrong on our side"), "friendly error missing");
    check(!text.includes("stack trace"), "raw server error shown");
    await shot("18-error-state");
    await page.unroute("**/api/permits");
    await tid("button-retry").click();
    await tid("town-group-Bethel").waitFor();
  });

  console.log("Account");
  await test("account page: add and remove a second vehicle", async () => {
    await go("/account");
    check((await tid("text-account-email").textContent()) === userEmail, "email not shown");
    await audit("account");
    await shot("19-account");
    await tid("button-add-vehicle").click();
    await tid("option-trailer").click();
    await tid("input-vehicle-name").fill("Spare Trailer");
    await tid("button-save-vehicle").click();
    await page.waitForURL("**/account");
    await page.getByText("Spare Trailer").waitFor();
    // Internal audit: a name can be corrected, including on a vehicle that has permits.
    await page.getByRole("button", { name: "Rename Spare Trailer" }).click();
    await tid("input-rename-vehicle").fill("Spare Trailer 2");
    await tid("button-save-vehicle-name").click();
    await page.getByText("Spare Trailer 2").waitFor();
    check((await page.getByRole("button", { name: "Rename Sam's Tacos" }).count()) === 1, "a vehicle with permits must still be renamable");
    await page.getByRole("button", { name: "Remove Spare Trailer 2" }).click();
    await page.getByText("Spare Trailer 2").waitFor({ state: "detached" });
    check((await page.getByRole("button", { name: "Remove Sam's Tacos" }).count()) === 0, "vehicle with permits must not be removable here");
  });

  await test("change password: wrong current password is refused, right one works", async () => {
    await tid("button-open-change-password").click();
    await tid("input-current-password").fill("not-my-password");
    await tid("input-new-password").fill(NEW_PASSWORD);
    await tid("button-change-password").click();
    await page.getByText("Your current password is not correct.").waitFor();
    await tid("input-current-password").fill(PASSWORD);
    await tid("button-change-password").click();
    await tid("text-password-changed").waitFor();
  });

  await test("sign out, wrong password is refused, new password works", async () => {
    await signOut();
    await go("/auth");
    await tid("input-email").fill(userEmail);
    await tid("input-password").fill(PASSWORD);
    await tid("button-submit-auth").click();
    await tid("text-form-error").waitFor();
    await audit("sign in, error");
    await shot("20-sign-in-error");
    await tid("input-password").fill(NEW_PASSWORD);
    await tid("button-submit-auth").click();
    await tid("card-next-step").waitFor();
  });

  await test("sign-in cannot be used to bounce people to another website", async () => {
    await signOut();
    await go("/auth?next=https://example.org/phish");
    await tid("input-email").fill(userEmail);
    await tid("input-password").fill(NEW_PASSWORD);
    await tid("button-submit-auth").click();
    await tid("card-next-step").waitFor();
    check(new URL(page.url()).origin === new URL(BASE).origin && new URL(page.url()).pathname === "/", `landed on ${page.url()}`);
    await signOut();
    await go("/auth?next=%2Fpermits");
    await tid("input-email").fill(userEmail);
    await tid("input-password").fill(NEW_PASSWORD);
    await tid("button-submit-auth").click();
    await page.waitForURL("**/permits");
  });

  await test("forgotten password: email link lets the person choose a new one", async () => {
    await signOut();
    const outbox = process.env.EMAIL_OUTBOX_FILE;
    check(outbox, "EMAIL_OUTBOX_FILE not set");
    await go("/auth");
    await tid("link-forgot-password").click();
    await tid("input-email").fill(userEmail);
    await audit("forgot password");
    await tid("button-send-reset").click();
    await tid("text-reset-sent").waitFor();
    await shot("21-reset-sent");
    const lines = fs.readFileSync(outbox, "utf8").trim().split("\n").map((line) => JSON.parse(line));
    const mail = lines.reverse().find((m) => m.to === userEmail);
    check(mail, "no reset email written");
    const link = mail.text.match(/https?:\/\/\S+reset-password\?token=\S+/)?.[0];
    check(link, "no link in the email");
    await page.goto(link.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: "networkidle" });
    await tid("input-new-password").fill("x");
    await tid("button-save-password").click();
    await tid("text-form-error").waitFor();
    await tid("input-new-password").fill(PASSWORD);
    await audit("reset password");
    await tid("button-save-password").click();
    await tid("text-reset-done").waitFor();
    await page.goto(link.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: "networkidle" });
    await tid("input-new-password").fill(PASSWORD);
    await tid("button-save-password").click();
    check((await tid("text-form-error").textContent()).includes("expired or was already used"), "used link accepted twice");
    await signIn(userEmail, PASSWORD);
  });

  console.log("Staff");
  await test("ordinary users cannot open staff pages", async () => {
    for (const url of ["/admin", "/admin/sources"]) {
      await go(url);
      await tid("text-not-found").waitFor();
    }
    check((await page.request.get(BASE + "/api/admin/users")).status() >= 401, "admin API open to users");
  });

  await test("staff record an official source for a town", async () => {
    await signOut();
    await signIn(process.env.OWNER_EMAIL, process.env.OWNER_PASSWORD);
    await go("/account");
    await tid("link-admin-sources").click();
    await tid("text-checked-count").waitFor();
    check((await tid("text-checked-count").textContent()).startsWith("0 of 169"), "expected no checked towns on a fresh database");
    await audit("town sources");
    await tid("input-source-search").fill("Bethel");
    await tid("source-town-Bethel").click();
    await tid("button-save-source").click();
    check((await tid("text-form-error").textContent()).includes("https://"), "missing link accepted");
    await tid("input-source-url").fill("https://example.gov/health/food-trucks");
    await tid("input-source-date").fill("2026-12-01");
    await tid("input-source-note").fill("Test entry made by the automated check.");
    await audit("town source form");
    await shot("22-staff-town-source");
    await tid("button-save-source").click();
    await tid("text-checked-count").waitFor();
    check((await tid("text-checked-count").textContent()).startsWith("1 of 169"), "town not marked checked");
  });

  await test("staff tools page opens for staff", async () => {
    await go("/admin");
    await page.waitForFunction(() => document.body.innerText.length > 200);
    check((await tid("text-not-found").count()) === 0, "staff tools missing");
    await signOut();
  });

  await test("a checked town shows its source link and last-checked date to users", async () => {
    await signIn(userEmail, PASSWORD);
    await go(bethelUrl);
    await tid("town-status-verified").waitFor();
    check((await tid("link-official-source").getAttribute("href")) === "https://example.gov/health/food-trucks", "wrong source link");
    check((await tid("text-last-checked").textContent()) === "Dec 1, 2026", `last checked was ${await tid("text-last-checked").textContent()}`);
    check((await tid("town-status-unverified").count()) === 0, "still marked unverified");
    check(!(await tid("text-fee").textContent()).includes("unconfirmed"), "fee still labelled unconfirmed");
    await audit("permit page, checked town");
    await shot("23-permit-checked-town");
  });

  await test("recommended tool: shown low on home with its labels, and stays closed once closed", async () => {
    const REF = "https://choose.tabl.page/?ref=biz_ZnXo6WM4";
    await go("/");
    const card = tid("card-recommended-tool");
    await card.waitFor();
    const text = await card.textContent();
    check(text.includes("Recommended tool, not a permit requirement"), "label missing");
    check(text.includes("referral link") && text.includes("may receive a referral bonus"), "disclosure missing");
    const link = tid("link-tool-tabl");
    check((await link.getAttribute("href")) === REF, "wrong link");
    check((await link.getAttribute("target")) === "_blank" && (await link.getAttribute("rel")).includes("noopener"), "link must open in a new tab with noopener");
    const below = await page.evaluate(() => {
      const top = (id) => document.querySelector(`[data-testid="${id}"]`).getBoundingClientRect().top;
      return top("card-recommended-tool") > top("card-next-step") && top("card-recommended-tool") > top("due-empty");
    });
    check(below, "card must sit below the next step and due soon");
    await audit("home with recommended tool");
    await shot("24-home-recommended-tool");
    await tid("button-dismiss-tool").click();
    await card.waitFor({ state: "detached" });
    await page.reload({ waitUntil: "networkidle" });
    await tid("card-next-step").waitFor();
    check((await card.count()) === 0, "card came back after reload");
    await signOut();
    await signIn(userEmail, PASSWORD);
    await tid("card-next-step").waitFor();
    check((await card.count()) === 0, "card came back after signing in again");
    await go(bethelUrl);
    await tid("text-permit-title").waitFor();
    check(!(await page.content()).includes("tabl.page"), "tool link must not appear on a permit checklist");
    await go("/account");
    await tid("link-recommended-tools").click();
    await tid("tool-tabl").waitFor();
    check((await tid("text-tool-disclosure").textContent()).includes("referral"), "disclosure missing on tools page");
    await audit("recommended tools page");
    await shot("25-recommended-tools");
  });

  await test("recommended tool link is not on any signed-out page", async () => {
    await signOut();
    for (const url of ["/", "/auth", "/auth?mode=register", "/forgot-password", "/privacy", "/terms", "/no-such-page"]) {
      await go(url);
      check(!(await page.content()).includes("tabl.page"), `referral link found on ${url}`);
    }
    await go("/tools");
    check(page.url().includes("/auth"), "tools page must need sign-in");
    await signIn(userEmail, PASSWORD);
  });

  await test("keyboard: skip link is first, checklist can be ticked with the space bar", async () => {
    await go(bethelUrl);
    await page.keyboard.press("Tab");
    check((await page.evaluate(() => document.activeElement?.textContent?.trim())) === "Skip to content", "skip link is not first");
    const box = page.locator("[data-testid^='check-'] input").first();
    await box.focus();
    const before = await box.isChecked();
    await page.keyboard.press("Space");
    check((await box.isChecked()) !== before, "space bar did not tick the box");
    const outline = await box.evaluate((el) => getComputedStyle(el).outlineStyle);
    check(outline !== "none", "no visible focus outline");
  });

  console.log("Checks added by the internal audit");
  // Small helpers for the tests below: call the API as the signed-in test user.
  const api = (method, url, body) =>
    page.evaluate(
      async ([m, u, b]) => {
        const res = await fetch(u, { method: m, headers: b ? { "Content-Type": "application/json" } : {}, body: b ? JSON.stringify(b) : undefined });
        return { status: res.status, json: await res.json().catch(() => null) };
      },
      [method, url, body],
    );
  const LONG = "Supercalifragilisticexpialidocious".repeat(3).slice(0, 100);

  await test("checklist wording does not state town rules as fact", async () => {
    await go(bethelUrl);
    await tid("text-permit-title").waitFor();
    const helps = await page.locator("[data-testid^='check-'] span.text-sm").allTextContents();
    check(helps.length > 0, "no checklist descriptions found");
    for (const text of helps) check(/may ask/.test(text), `checklist description reads as a rule: "${text}"`);
    check(!/fire marshal|by the health department/i.test(helps.join(" ")), "description names who inspects");
  });

  await test("very long truck and event names do not push the page sideways", async () => {
    await go("/");
    const town = (await api("GET", "/api/towns")).json.find((t) => t.townName === "Danbury");
    const vehicle = (await api("POST", "/api/profiles", { vehicleType: "trailer", vehicleName: LONG })).json;
    const permit = (await api("POST", "/api/permits", { profileId: vehicle.id, townId: town.id, permitType: "temporary", eventName: LONG.repeat(2) })).json;
    for (const url of [`/permits/${permit.id}`, "/permits", "/", "/account"]) {
      await go(url);
      await page.locator("main").waitFor();
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      check(!sideways, `${url} scrolls sideways with a long name`);
    }
    await page.setViewportSize({ width: 320, height: 640 });
    for (const url of [`/permits/${permit.id}`, "/", "/new-permit", "/account", "/tools"]) {
      await go(url);
      await page.locator("main").waitFor();
      const sideways = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      check(!sideways, `${url} scrolls sideways at 320px wide`);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await api("DELETE", `/api/permits/${permit.id}`);
    await api("DELETE", `/api/profiles/${vehicle.id}`);
  });

  await test("dates do not shift by a day in US time zones", async () => {
    await go("/");
    const town = (await api("GET", "/api/towns")).json.find((t) => t.townName === "Danbury");
    const vehicle = (await api("GET", "/api/profiles")).json[0];
    const state = await context.storageState();
    for (const timezoneId of ["America/New_York", "America/Los_Angeles", "Pacific/Auckland"]) {
      const permit = (await api("POST", "/api/permits", { profileId: vehicle.id, townId: town.id, permitType: "seasonal", status: "approved" })).json;
      const zoned = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId, storageState: state });
      const zonedPage = await zoned.newPage();
      try {
        await zonedPage.goto(`${BASE}/permits/${permit.id}`, { waitUntil: "networkidle" });
        const today = await zonedPage.evaluate(() => {
          const d = new Date();
          return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        });
        const shift = (iso, days) => {
          const d = new Date(`${iso}T00:00:00Z`);
          d.setUTCDate(d.getUTCDate() + days);
          return d.toISOString().slice(0, 10);
        };
        const cases = [[0, "Runs out today.", "Approved"], [1, "Runs out tomorrow.", "Approved"], [-1, "Ran out yesterday.", "Expired"]];
        for (const [offset, wanted, pill] of cases) {
          const typed = shift(today, offset);
          await zonedPage.getByTestId("input-expiry-date").fill(typed);
          await zonedPage.waitForFunction((w) => document.querySelector('[data-testid="text-expiry-status"]')?.textContent === w, wanted, { timeout: 5000 }).catch(() => {});
          const got = await zonedPage.getByTestId("text-expiry-status").textContent();
          check(got === wanted, `${timezoneId}: end date ${typed} (today is ${today}) says "${got}", expected "${wanted}"`);
          await zonedPage.reload({ waitUntil: "networkidle" });
          check((await zonedPage.getByTestId("input-expiry-date").inputValue()) === typed, `${timezoneId}: saved date changed after reload`);
          check((await zonedPage.locator("main").textContent()).includes(pill), `${timezoneId}: expected status ${pill} for ${typed}`);
        }
        // "Sent on" uses the day on the person's phone.
        await zonedPage.evaluate(async (id) => {
          await fetch(`/api/permits/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "draft", expiryDate: null }) });
        }, permit.id);
        await zonedPage.reload({ waitUntil: "networkidle" });
        await zonedPage.getByTestId("button-mark-sent").click();
        await zonedPage.getByTestId("text-sent-on").waitFor();
        const localDay = await zonedPage.evaluate(() => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }));
        check((await zonedPage.getByTestId("text-sent-on").textContent()).includes(localDay), `${timezoneId}: sent date is not the local day ${localDay}`);
      } finally {
        await zoned.close();
        await api("DELETE", `/api/permits/${permit.id}`);
      }
    }
  });

  await test("typing an end date on a keyboard saves the finished date only, never a half-typed year", async () => {
    await go("/");
    const town = (await api("GET", "/api/towns")).json.find((t) => t.townName === "Danbury");
    const vehicle = (await api("GET", "/api/profiles")).json[0];
    const permit = (await api("POST", "/api/permits", { profileId: vehicle.id, townId: town.id, permitType: "seasonal", status: "approved" })).json;
    const desktop = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: "en-US", storageState: await context.storageState() });
    const desktopPage = await desktop.newPage();
    const sent = [];
    desktopPage.on("request", (request) => {
      if (request.method() === "PATCH") sent.push(request.postData());
    });
    try {
      await desktopPage.goto(`${BASE}/permits/${permit.id}`, { waitUntil: "networkidle" });
      await desktopPage.getByTestId("input-expiry-date").focus();
      await desktopPage.keyboard.type("03152028", { delay: 120 });
      await desktopPage.waitForTimeout(800);
      check((await desktopPage.getByTestId("input-expiry-date").inputValue()) === "2028-03-15", `box shows ${await desktopPage.getByTestId("input-expiry-date").inputValue()}`);
      check((await desktopPage.evaluate(() => document.activeElement?.id)) === "expiryDate", "the date box lost its place while typing");
      check(sent.length === 1 && sent[0].includes("2028-03-15"), `saves sent: ${sent.join(" ")}`);
      const saved = (await api("GET", `/api/permits/${permit.id}`)).json.expiryDate;
      check(saved === "2028-03-15T00:00:00.000Z", `saved ${saved}`);
    } finally {
      await desktop.close();
      await api("DELETE", `/api/permits/${permit.id}`);
    }
  });

  await test("closing the recommended tool is remembered on another device", async () => {
    // The card was closed earlier in this run. A different browser (no saved browser data) signs in.
    const other = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const otherPage = await other.newPage();
    try {
      await otherPage.goto(`${BASE}/auth`, { waitUntil: "networkidle" });
      await otherPage.getByTestId("input-email").fill(userEmail);
      await otherPage.getByTestId("input-password").fill(PASSWORD);
      await otherPage.getByTestId("button-submit-auth").click();
      await otherPage.getByTestId("card-next-step").waitFor();
      await otherPage.waitForLoadState("networkidle");
      check((await otherPage.getByTestId("card-recommended-tool").count()) === 0, "card is back on a second device");
    } finally {
      await other.close();
    }
  });

  await test("if the server cannot say who is signed in, the app says so instead of showing the sign-in page", async () => {
    await page.route("**/api/auth/session", (route) => route.fulfill({ status: 500, contentType: "application/json", body: '{"message":"boom"}' }));
    await page.goto(BASE + "/permits", { waitUntil: "networkidle" });
    await tid("state-error").waitFor();
    check(new URL(page.url()).pathname === "/permits", "was sent away from the page");
    await page.unroute("**/api/auth/session");
    await tid("button-retry").click();
    await tid("text-page-title").waitFor();
    check((await tid("text-page-title").textContent()) === "My permits", "retry did not bring the page back");
  });

  await test("a session that ended sends the person to sign in and back", async () => {
    await go(bethelUrl);
    await tid("text-permit-title").waitFor();
    await context.clearCookies();
    await page.locator("[data-testid^='check-'] input").first().click();
    await page.waitForURL((url) => url.pathname === "/auth");
    check(new URL(page.url()).searchParams.get("next") === bethelUrl, "the page to return to was not kept");
    await tid("input-email").fill(userEmail);
    await tid("input-password").fill(PASSWORD);
    await tid("button-submit-auth").click();
    await page.waitForURL((url) => url.pathname === bethelUrl);
    await settle();
  });

  await test("a town with only stand-in data never shows the general list as that town's rules, even once a source is recorded", async () => {
    const town = (await api("GET", "/api/towns")).json.find((t) => t.townName === "Andover");
    check(town.placeholderData === true, "Andover should only have stand-in data in the seed");
    const vehicle = (await api("GET", "/api/profiles")).json[0];
    const permit = (await api("POST", "/api/permits", { profileId: vehicle.id, townId: town.id, permitType: "yearly" })).json;
    await signOut();
    await signIn(process.env.OWNER_EMAIL, process.env.OWNER_PASSWORD);
    const saved = await api("PATCH", `/api/admin/towns/${town.id}`, { officialSourceUrl: "https://example.gov/andover", officialSourceCheckedAt: "2026-12-02" });
    check(saved.status === 200 && saved.json.verification.verified, "could not record a source");
    const bad = await api("PATCH", `/api/admin/towns/${town.id}`, { portalUrl: "javascript:alert(1)" });
    check(bad.status === 400, "a town website that is not a web link was accepted");
    await signOut();
    await signIn(userEmail, PASSWORD);
    await go(`/permits/${permit.id}`);
    await tid("text-permit-title").waitFor();
    const heading = await page.locator("#checklist-title").textContent();
    check(heading === "Paperwork towns commonly ask for", `heading was "${heading}"`);
    check((await tid("text-checklist-caveat").textContent()).includes("general starting list"), "general-list caveat missing");
    check((await tid("text-fee").count()) === 0, "stand-in fee must not be shown");
    await api("DELETE", `/api/permits/${permit.id}`);
  });

  await test("no page crashed while the tests ran", async () => {
    check(pageErrors.length === 0, `page errors: ${pageErrors.join(" | ")}`);
  });

  await browser.close();

  const failed = results.filter((r) => !r.ok);
  console.log(`\naccessibility scans: ${axeFindings.length} screens, ${axeFindings.reduce((n, f) => n + f.serious, 0)} serious or critical, ${axeFindings.reduce((n, f) => n + f.other, 0)} lesser`);
  for (const f of axeFindings.filter((x) => x.ids.length)) console.log(`  ${f.label}: ${f.ids.join(", ")}`);
  console.log(`browser tests: ${results.length} run, ${results.length - failed.length} passed, ${failed.length} failed`);
  process.exit(failed.length ? 1 : 0);
}

main().catch(async (error) => {
  console.error(error);
  if (browser) await browser.close();
  process.exit(1);
});
