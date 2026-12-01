"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "nastaveni.html"), "utf8");
const js = fs.readFileSync(path.join(root, "js", "identity-settings.js"), "utf8");
const DEFAULT_STATE = { status: "not_started", payoutsReady: false };
const LINK = "https://verify.didit.me/session/mock-token";
function element(id) {
  const listeners = new Map(), attributes = new Map(), classes = new Set();
  return {
    id, textContent: "", hidden: true, disabled: true, dataset: {},
    classList: { toggle(name, flag) { if (flag) classes.add(name); else classes.delete(name); }, contains(name) { return classes.has(name); } },
    setAttribute(name, value) { attributes.set(name, value); }, getAttribute(name) { return attributes.get(name) || null; },
    addEventListener(name, fn) { listeners.set(name, fn); }, emit(name, event = {}) { listeners.get(name)?.(event); }
  };
}
function harness(options = {}) {
  const events = new Map(), windowEvents = new Map(), elements = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => [match[1], element(match[1])]));
  const calls = [], redirects = [], timers = new Map(), history = [];
  let language = options.language || "cs", state = options.state || DEFAULT_STATE, observer, nextTimer = 0;
  const location = new URL(options.href || "https://rentulo.eu/nastaveni.html");
  location.assign = (url) => redirects.push(url);
  const document = { hidden: false, getElementById: (id) => elements.get(id) || null,
    addEventListener: (name, fn) => events.set(name, fn) };
  const window = {
    location, getRentuloLanguage: () => language,
    history: { state: null, replaceState: (_state, _title, url) => history.push(url) },
    addEventListener: (name, fn) => windowEvents.set(name, fn),
    rentuloSupabase: { functions: { invoke: async (name, args) => {
      calls.push({ name, action: args.body.action });
      if (args.body.action === "status") {
        return options.read ? options.read(calls.filter(c => c.action === "status").length) : { data: state };
      }
      return options.start ? options.start() : { data: { status: "Not Started", url: LINK } };
    } } }
  };
  if (options.gate) window.rentuloIdentityGate = options.gate;
  const sandbox = { URL, window, document, getCurrentSupabaseUser: async () => options.user || null, RENTULO_DEPLOY_TARGET: options.target || "test",
    SUPABASE_URL: options.supabaseUrl || "https://vspposovhdgvbeukoivh.supabase.co/",
    setTimeout: (fn, delay) => { const id = ++nextTimer; timers.set(id, { fn, delay }); return id; },
    clearTimeout: (id) => timers.delete(id), MutationObserver: class { constructor(cb) { observer = cb; } observe() {} } };
  vm.runInNewContext(js, sandbox);
  return {
    elements, calls, redirects, timers, history, document,
    async init() { events.get("DOMContentLoaded")?.(); await tick(); },
    async click() { elements.get("identitySettingsButton").emit("click"); await tick(); },
    async changeLanguage(value) { language = value; events.get("rentuloLanguageChanged")?.(); await tick(); },
    async show() { document.hidden = false; events.get("visibilitychange")?.(); await tick(); },
    async hide() { document.hidden = true; events.get("visibilitychange")?.(); await tick(); },
    async fireTimer() { const first = timers.entries().next().value; assert.ok(first); const [id, timer] = first; timers.delete(id); timer.fn(); await tick(); },
    async saveProfile() { elements.get("saveProfileButton").setAttribute("aria-busy", "false"); observer?.(); await tick(); },
    setState(value) { state = value; },
    status() { return elements.get("identitySettingsStatus").textContent; },
    actionHidden() { return elements.get("identitySettingsAction").hidden; },
    buttonLabel() { return elements.get("identitySettingsButtonLabel").textContent; },
  };
}
const tick = () => new Promise(resolve => setImmediate(resolve));

test("identity card is initially hidden, placed before payouts, and uses the existing settings design", () => {
  assert.match(html, /<section class="settings-card" id="identitySettingsSection" hidden>/);
  assert.ok(html.indexOf('id="identitySettingsSection"') < html.indexOf('id="connectSettingsSection"'));
  assert.match(html, /<script src="js\/identity-settings\.js"><\/script>/);
  const fragment = html.slice(html.indexOf('id="identitySettingsSection"'), html.indexOf('id="connectSettingsSection"'));
  assert.equal((fragment.match(/<button\b/g) || []).length, 1);
  assert.match(fragment, /class="connect-status"/);
});
for (const options of [{ target: "prod" }, { href: "https://rentulo.com/nastaveni.html" }, { href: "https://preview.vercel.app/nastaveni.html" }, { supabaseUrl: "https://prod.supabase.co/" }]) {
  test(`non-TEST settings stay hidden: ${JSON.stringify(options)}`, async () => {
    const h = harness(options); await h.init();
    assert.equal(h.elements.get("identitySettingsSection").hidden, true);
    assert.equal(h.calls.length, 0);
  });
}
for (const [status, label, action] of [
  ["not_started", "Neověřeno", "Ověřit totožnost"],
  ["unfinished", "Nedokončeno", "Pokračovat v ověření"],
  ["review", "Probíhá kontrola", null],
  ["verified", "Ověřeno", null],
  ["failed", "Ověření neúspěšné", "Zkusit znovu"],
]) {
  test(`renders ${status} with only the relevant action`, async () => {
    const h = harness({ state: { status, payoutsReady: false } }); await h.init();
    assert.equal(h.status(), label);
    assert.equal(h.actionHidden(), !action);
    assert.equal(h.elements.get("identitySettingsButton").disabled, !action);
    if (action) assert.equal(h.buttonLabel(), action);
    else { await h.click(); assert.deepEqual(h.calls.map(x => x.action), ["status"]); }
  });
}
test("all five translations switch live and keep the same backend state", async () => {
  const h = harness({ state: { status: "not_started", payoutsReady: true } }); await h.init();
  const labels = { cs: ["Neověřeno", "Ověřit totožnost"], sk: ["Neoverené", "Overiť totožnosť"], en: ["Not verified", "Verify identity"], de: ["Nicht verifiziert", "Identität verifizieren"], pl: ["Niezweryfikowano", "Zweryfikuj tożsamość"] };
  const stripeNotes = new Set();
  const testNotes = new Set();
  for (const [lang, [status, action]] of Object.entries(labels)) {
    await h.changeLanguage(lang);
    assert.equal(h.status(), status);
    assert.equal(h.buttonLabel(), action);
    assert.equal(h.elements.get("identitySettingsStripeNote").hidden, false);
    stripeNotes.add(h.elements.get("identitySettingsStripeNote").textContent);
    testNotes.add(h.elements.get("identitySettingsTestNote").textContent);
  }
  assert.equal(stripeNotes.size, 5);
  assert.equal(testNotes.size, 5);
  assert.equal(h.calls.length, 1);
});
test("verified user does not see the Stripe explanation; name mismatch provides useful instructions", async () => {
  const h = harness({ state: { status: "verified", payoutsReady: true } }); await h.init();
  assert.equal(h.elements.get("identitySettingsStripeNote").hidden, true);
  h.setState({ status: "failed", payoutsReady: true, reason: "name_mismatch" }); await h.saveProfile();
  assert.match(h.elements.get("identitySettingsNote").textContent, /Jméno/);
  assert.equal(h.elements.get("identitySettingsStripeNote").hidden, false);
});
test("start and resume send only the fixed action and use a validated hosted URL", async () => {
  for (const status of ["not_started", "unfinished", "failed"]) {
    const h = harness({ state: { status, payoutsReady: false } }); await h.init(); await h.click(); await h.click();
    assert.deepEqual(h.calls, [{ name: "create-didit-session", action: "status" }, { name: "create-didit-session", action: "start" }]);
    assert.deepEqual(h.redirects, [LINK]);
  }
});
test("untrusted hosted URL is refused and status is refreshed", async () => {
  const h = harness({ start: () => ({ data: { status: "Not Started", url: "https://verify.didit.me.evil.test/session/token" } }) });
  await h.init(); await h.click();
  assert.deepEqual(h.redirects, []);
  assert.deepEqual(h.calls.map(c => c.action), ["status", "start", "status"]);
  assert.match(h.elements.get("identitySettingsMessage").textContent, /nepodařilo otevřít/);
});
test("a status API failure does not offer a new verification session; retry only reads", async () => {
  const h = harness({ read: n => n === 1 ? { error: true } : { data: DEFAULT_STATE } });
  await h.init(); assert.equal(h.status(), "Stav není dostupný"); assert.equal(h.buttonLabel(), "Načíst stav znovu");
  await h.click(); assert.equal(h.status(), "Neověřeno"); assert.deepEqual(h.calls.map(c => c.action), ["status", "status"]);
});
test("forged callback cannot grant verified state; waits briefly and reloads server status", async () => {
  const h = harness({ href: "https://rentulo.eu/nastaveni.html?didit=return&verificationSessionId=forged&status=Approved&keep=1", state: { status: "unfinished", payoutsReady: false } });
  await h.init(); assert.equal(h.status(), "Probíhá kontrola"); assert.equal(h.actionHidden(), true);
  assert.deepEqual(h.history, ["/nastaveni.html?keep=1"]);
  await h.click(); assert.deepEqual(h.calls.map(c => c.action), ["status"]);
  h.setState({ status: "failed", payoutsReady: false }); await h.fireTimer();
  assert.equal(h.status(), "Ověření neúspěšné"); assert.equal(h.timers.size, 0);
});
test("approved only after trusted API reports verified on return", async () => {
  const h = harness({ href: "https://rentulo.eu/nastaveni.html?verificationSessionId=test&status=Declined", state: { status: "unfinished", payoutsReady: false } });
  await h.init(); h.setState({ status: "verified", payoutsReady: false }); await h.fireTimer();
  assert.equal(h.status(), "Ověřeno"); assert.equal(h.actionHidden(), true);
});
test("return polling is bounded if verification was not finished", async () => {
  const h = harness({ href: "https://rentulo.eu/nastaveni.html?didit=return", state: { status: "unfinished", payoutsReady: false } });
  await h.init(); for (let i = 0; i < 5; i++) await h.fireTimer();
  assert.equal(h.status(), "Nedokončeno"); assert.equal(h.buttonLabel(), "Pokračovat v ověření"); assert.equal(h.timers.size, 0);
});
test("pending review refreshes only while visible, and stops when the result changes", async () => {
  const h = harness({ state: { status: "review", payoutsReady: false } }); await h.init();
  assert.equal([...h.timers.values()][0].delay, 30000); await h.hide(); assert.equal(h.timers.size, 0);
  h.setState({ status: "declined", payoutsReady: false }); await h.show(); assert.equal(h.status(), "Stav není dostupný");
  h.setState({ status: "failed", payoutsReady: false }); await h.click(); assert.equal(h.status(), "Ověření neúspěšné");
  assert.equal(h.timers.size, 0);
});

test("return link appears only for an account-bound continuation and never submits automatically", async () => {
  const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const href = "/nabidka/cccccccc-cccc-4ccc-8ccc-cccccccccccc?od=2027-01-02&do=2027-01-04&cas=13%3A45";
  let cleared = 0;
  const h = harness({ state: { status: "verified", payoutsReady: false }, user: { id }, gate: {
    readReturn: userId => { assert.equal(userId, id); return { href, kind: "booking" }; },
    returnLabel: kind => { assert.equal(kind, "booking"); return "Zpět k rezervaci"; },
    clearReturn: () => { cleared++; }
  } });
  await h.init();
  assert.equal(h.elements.get("identitySettingsReturn").hidden, false);
  assert.equal(h.elements.get("identitySettingsReturnLink").href, href);
  assert.equal(h.elements.get("identitySettingsReturnLink").textContent, "Zpět k rezervaci");
  assert.deepEqual(h.redirects, []);
  assert.equal(h.actionHidden(), true);
  h.elements.get("identitySettingsReturnLink").emit("click");
  assert.equal(cleared, 1);
  const ordinary = harness({ user: { id }, gate: { readReturn: () => null, clearReturn() {} } });
  await ordinary.init();
  assert.equal(ordinary.elements.get("identitySettingsReturn").hidden, true);
});
