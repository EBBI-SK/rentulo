"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "nastaveni.html"), "utf8");
const js = fs.readFileSync(path.join(root, "js", "identity-settings.js"), "utf8");
const DEFAULT_STATE = { status: "not_started", payoutsReady: false, consentActive: false, cleanupPending: false, currentConsent: false, manualPending: false };
const flags = s => ({...DEFAULT_STATE,...s});
const LINK = "https://verify.didit.me/session/mock-token";
function element(id) {
  const listeners = new Map(), attributes = new Map(), classes = new Set();
  return {
    id, textContent: "", hidden: true, disabled: true, checked: false, dataset: {}, append(child) { child.parentElement = this; },
    classList: { toggle(name, flag) { if (flag) classes.add(name); else classes.delete(name); }, contains(name) { return classes.has(name); } },
    setAttribute(name, value) { attributes.set(name, value); }, getAttribute(name) { return attributes.get(name) || null; },
    addEventListener(name, fn) { listeners.set(name, fn); }, emit(name, event = {}) { listeners.get(name)?.(event); }
  };
}
function harness(options = {}) {
  const events = new Map(), windowEvents = new Map(), elements = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => [match[1], element(match[1])]));
  const calls = [], bodies = [], redirects = [], timers = new Map(), history = [], scrolls = [], frames = [];
  const observers = new Set();
  let language = options.language || "cs", state = options.state || DEFAULT_STATE, nextTimer = 0;
  const content = elements.get("settingsContent");
  const section = elements.get("identitySettingsSection");
  content.hidden = options.contentHidden !== false;
  section.getClientRects = () => content.hidden || section.hidden || options.noLayout ? [] : [{}];
  section.scrollIntoView = ({ block, behavior }) => {
    assert.equal(content.hidden, false);
    assert.equal(section.hidden, false);
    scrolls.push({ block, behavior });
  };
  const payouts=elements.get("connectSettingsSection");
  payouts.hidden=false;
  payouts.getClientRects=()=>content.hidden?[]:[{}];
  payouts.scrollIntoView=({block,behavior})=>{assert.equal(content.hidden,false);scrolls.push({block,behavior,target:"payouts"});};
  elements.get("identitySettingsReturn").parentElement=section;
  function notify(target, attribute) {
    for (const observer of [...observers]) {
      if (observer.target === target && observer.attributes.includes(attribute)) observer.callback();
    }
  }
  function flushFrames() { while (frames.length) frames.shift()(); }
  const location = new URL(options.href || "https://rentulo.com/nastaveni.html");
  location.assign = (url) => redirects.push(url);
  const document = { hidden: false, getElementById: (id) => elements.get(id) || null,
    addEventListener: (name, fn) => events.set(name, fn) };
  const window = {
    location, getRentuloLanguage: () => language,
    requestAnimationFrame: fn => frames.push(fn),
    history: { state: null, replaceState: (_state, _title, url) => history.push(url) },
    addEventListener: (name, fn) => windowEvents.set(name, fn),
    rentuloSupabase: { functions: { invoke: async (name, args) => {
      calls.push({ name, action: args.body.action }); bodies.push(JSON.parse(JSON.stringify(args.body)));
      if (args.body.action === "status") {
        const result = options.read ? options.read(calls.filter(c => c.action === "status").length) : { data: state };
        return result.data && !options.rawState ? {...result,data:flags(result.data)} : result;
      }
      if (["manual","withdraw"].includes(args.body.action)) {
        if (options.privacyError) return {error:true};
        const manual=args.body.action==="manual";
        state=flags({status:manual?"review":state.status==="verified"?"verified":"not_started",payoutsReady:state.payoutsReady,manualPending:manual,cleanupPending:!!state.consentActive});
        return {data:{result:manual?"manual_requested":"withdrawn"}};
      }
      return options.start ? options.start() : { data: { status: "Not Started", url: LINK } };
    } } }
  };
  if (options.gate) window.rentuloIdentityGate = options.gate;
  const sandbox = { URL, window, document, getCurrentSupabaseUser: async () => options.user || null, RENTULO_DEPLOY_TARGET: options.target || "prod",
    SUPABASE_URL: options.supabaseUrl || "https://tfvgxrdjrpicgtvovehl.supabase.co/",
    setTimeout: (fn, delay) => { const id = ++nextTimer; timers.set(id, { fn, delay }); return id; },
    clearTimeout: (id) => timers.delete(id), MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target, options) { this.target = target; this.attributes = options.attributeFilter; observers.add(this); }
      disconnect() { observers.delete(this); }
    } };
  vm.runInNewContext(js, sandbox);
  return {
    elements, calls, bodies, redirects, timers, history, document, scrolls, frames,
    async init() { events.get("DOMContentLoaded")?.(); await tick(); flushFrames(); },
    async setContentHidden(hidden) { content.hidden = hidden; notify(content, "hidden"); await tick(); flushFrames(); },
    async click() { elements.get("identitySettingsButton").emit("click"); await tick(); },
    async consent() { const checkbox=elements.get("identitySettingsConsent");checkbox.checked=true;checkbox.emit("change");await tick(); },
    async privacy(action) {elements.get(action==="manual"?"identitySettingsManual":"identitySettingsWithdraw").emit("click");await tick();},
    async changeLanguage(value) { language = value; events.get("rentuloLanguageChanged")?.(); await tick(); },
    async show() { document.hidden = false; events.get("visibilitychange")?.(); await tick(); },
    async hide() { document.hidden = true; events.get("visibilitychange")?.(); await tick(); },
    async fireTimer() { const first = timers.entries().next().value; assert.ok(first); const [id, timer] = first; timers.delete(id); timer.fn(); await tick(); },
    async saveProfile() { const button = elements.get("saveProfileButton"); button.setAttribute("aria-busy", "false"); notify(button, "aria-busy"); await tick(); },
    setState(value) { state = value; },
    async setPayoutStatus(value){const node=elements.get("connectSettingsStatus");node.dataset.status=value;notify(node,"data-status");await tick();flushFrames();},
    async clickReturn(){let prevented=false;elements.get("identitySettingsReturnLink").emit("click",{preventDefault(){prevented=true;}});await tick();flushFrames();return prevented;},
    status() { return elements.get("identitySettingsStatus").textContent; },
    actionHidden() { return elements.get("identitySettingsAction").hidden; },
    buttonLabel() { return elements.get("identitySettingsButtonLabel").textContent; },
  };
}
const tick = () => new Promise(resolve => setImmediate(resolve));

test("biometric consent uses the simplified wording in all five languages", async () => {
  const prefixes = { cs: "Souhlasím, aby ", sk: "Súhlasím, aby ", en: "I consent to ", de: "Ich willige ein, dass ", pl: "Wyrażam zgodę na " };
  for (const [language, prefix] of Object.entries(prefixes)) {
    const h = harness({ language });
    await h.init();
    assert.ok(h.elements.get("identitySettingsConsentText").textContent.startsWith(prefix), language);
    assert.equal(h.elements.get("identitySettingsConsent").checked, false, language);
    assert.equal(h.elements.get("identitySettingsButton").disabled, true, language);
  }
});

test("identity card is initially hidden, placed before payouts, and uses the existing settings design", () => {
  assert.match(html, /<section class="settings-card" id="identitySettingsSection" hidden>/);
  assert.ok(html.indexOf('id="identitySettingsSection"') < html.indexOf('id="connectSettingsSection"'));
  assert.match(html, /<script src="js\/identity-settings\.js"><\/script>/);
  const fragment = html.slice(html.indexOf('id="identitySettingsSection"'), html.indexOf('id="connectSettingsSection"'));
  assert.equal((fragment.match(/<button\b/g) || []).length, 3);
  assert.match(fragment, /id="identitySettingsConsent" type="checkbox" autocomplete="off"/);
  assert.match(fragment, /class="connect-status"/);
});
for (const options of [{ target: "test" }, { href: "https://rentulo.eu/nastaveni.html" }, { href: "https://preview.vercel.app/nastaveni.html" }, { supabaseUrl: "https://prod.supabase.co/" }]) {
  test(`non-PROD settings stay hidden: ${JSON.stringify(options)}`, async () => {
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
    assert.equal(h.elements.get("identitySettingsButton").disabled, true);
    if (action) { await h.consent(); assert.equal(h.elements.get("identitySettingsButton").disabled,false); }
    if (action) assert.equal(h.buttonLabel(), action);
    else { await h.click(); assert.deepEqual(h.calls.map(x => x.action), ["status"]); }
  });
}
test("all five translations switch live and keep the same backend state", async () => {
  const h = harness({ state: { status: "not_started", payoutsReady: true } }); await h.init();
  const labels = { cs: ["Neověřeno", "Ověřit totožnost"], sk: ["Neoverené", "Overiť totožnosť"], en: ["Not verified", "Verify identity"], de: ["Nicht verifiziert", "Identität verifizieren"], pl: ["Niezweryfikowano", "Zweryfikuj tożsamość"] };
  const stripeNotes = new Set();
  for (const [lang, [status, action]] of Object.entries(labels)) {
    await h.changeLanguage(lang);
    assert.equal(h.status(), status);
    assert.equal(h.buttonLabel(), action);
    assert.equal(h.elements.get("identitySettingsStripeNote").hidden, false);
    stripeNotes.add(h.elements.get("identitySettingsStripeNote").textContent);
  }
  assert.equal(stripeNotes.size, 5);
  assert.equal(h.calls.length, 1);
});
test("verified user does not see the Stripe explanation; name mismatch provides useful instructions", async () => {
  const h = harness({ state: { status: "verified", payoutsReady: true } }); await h.init();
  assert.equal(h.elements.get("identitySettingsStripeNote").hidden, true);
  h.setState({ status: "failed", payoutsReady: true, reason: "name_mismatch" }); await h.saveProfile();
  assert.match(h.elements.get("identitySettingsNote").textContent, /Jméno/);
  assert.equal(h.elements.get("identitySettingsStripeNote").hidden, false);
});
test("start and resume send explicit consent and use a validated hosted URL", async () => {
  for (const status of ["not_started", "unfinished", "failed"]) {
    const h = harness({ state: { status, payoutsReady: false } }); await h.init(); await h.consent(); await h.click(); await h.click();
    assert.deepEqual(h.calls, [{ name: "create-didit-session", action: "status" }, { name: "create-didit-session", action: "start" }]);
    assert.deepEqual(h.redirects, [LINK]);
    assert.deepEqual(h.bodies[1], {action:"start",consentAccepted:true,consentVersion:"rentulo-biometric-v1-2026-12-02",language:"cs"});
  }
});
test("untrusted hosted URL is refused and status is refreshed", async () => {
  const h = harness({ start: () => ({ data: { status: "Not Started", url: "https://verify.didit.me.evil.test/session/token" } }) });
  await h.init(); await h.consent(); await h.click();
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
  const h = harness({ href: "https://rentulo.com/nastaveni.html?didit=return&verificationSessionId=forged&status=Approved&keep=1", state: { status: "unfinished", payoutsReady: false } });
  await h.init(); assert.equal(h.status(), "Probíhá kontrola"); assert.equal(h.actionHidden(), true);
  assert.deepEqual(h.history, ["/nastaveni.html?keep=1"]);
  await h.click(); assert.deepEqual(h.calls.map(c => c.action), ["status"]);
  h.setState({ status: "failed", payoutsReady: false }); await h.fireTimer();
  assert.equal(h.status(), "Ověření neúspěšné"); assert.equal(h.timers.size, 0);
});
test("approved only after trusted API reports verified on return", async () => {
  const h = harness({ href: "https://rentulo.com/nastaveni.html?verificationSessionId=test&status=Declined", state: { status: "unfinished", payoutsReady: false } });
  await h.init(); h.setState({ status: "verified", payoutsReady: false }); await h.fireTimer();
  assert.equal(h.status(), "Ověřeno"); assert.equal(h.actionHidden(), true);
});
test("return polling is bounded if verification was not finished", async () => {
  const h = harness({ href: "https://rentulo.com/nastaveni.html?didit=return", state: { status: "unfinished", payoutsReady: false } });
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


test("identity anchor waits for settings to become visible and aligns only once", async () => {
  const h = harness({ href: "https://rentulo.com/nastaveni.html#identitySettingsSection" });
  await h.init();
  assert.deepEqual(h.scrolls, []);
  await h.setContentHidden(true); // failed load; a retry may reveal the page later
  assert.deepEqual(h.scrolls, []);
  await h.setContentHidden(false);
  assert.deepEqual(h.scrolls, [{ block: "start", behavior: "instant" }]);
  await h.setContentHidden(true); await h.setContentHidden(false);
  await h.saveProfile(); await h.changeLanguage("sk"); await h.show();
  assert.equal(h.scrolls.length, 1);
});
test("Didit callback without an anchor aligns after settings load", async () => {
  const h = harness({ href: "https://rentulo.com/nastaveni.html?didit=return&status=Approved" });
  await h.init(); assert.deepEqual(h.scrolls, []);
  await h.setContentHidden(false);
  assert.equal(h.scrolls.length, 1);
  assert.deepEqual(h.history, ["/nastaveni.html"]);
  await h.fireTimer(); assert.equal(h.scrolls.length, 1);
});
test("an already visible settings page aligns once, ordinary visits do not", async () => {
  const h = harness({ href: "https://rentulo.com/nastaveni.html#identitySettingsSection", contentHidden: false });
  await h.init(); assert.equal(h.scrolls.length, 1);
  const ordinary = harness({ contentHidden: false }); await ordinary.init();
  await ordinary.setContentHidden(true); await ordinary.setContentHidden(false);
  assert.deepEqual(ordinary.scrolls, []);
});
test("identity anchor does not scroll to a hidden or deactivated card", async () => {
  const h = harness({ href: "https://rentulo.com/nastaveni.html#identitySettingsSection" });
  await h.init(); h.elements.get("identitySettingsSection").hidden = true;
  await h.setContentHidden(false); assert.deepEqual(h.scrolls, []);
  const noLayout = harness({ href: "https://rentulo.com/nastaveni.html#identitySettingsSection", contentHidden: false, noLayout: true });
  await noLayout.init(); assert.deepEqual(noLayout.scrolls, []);
});


function offerContinuation(){
  let cleared=0;
  const href="/moje-nabidky.html#offer-cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  return {href,get cleared(){return cleared;},readReturn:()=>({href,kind:"offer"}),returnLabel:()=>"Zpět k nabídce",payoutLabel:()=>"Pokračovat k nastavení výplat",clearReturn(){cleared++;}};
}
test("owner with identity complete continues to the Stripe section using the same return link",async()=>{
  const gate=offerContinuation();const h=harness({href:"https://rentulo.com/nastaveni.html?didit=return",state:{status:"verified",payoutsReady:false},user:{id:"owner"},gate});
  await h.init();await h.setContentHidden(false);await h.setPayoutStatus("not_started");
  assert.equal(h.elements.get("identitySettingsReturnLink").href,"#connectSettingsSection");
  assert.equal(h.elements.get("identitySettingsReturnLink").textContent,"Pokračovat k nastavení výplat");
  assert.equal(await h.clickReturn(),true);assert.equal(gate.cleared,0);
  assert.equal(h.elements.get("identitySettingsReturn").parentElement.id,"connectSettingsSection");
  assert.equal(h.elements.get("identitySettingsReturnLink").href,gate.href);
  assert.equal(h.scrolls.at(-1).target,"payouts");
  assert.equal(await h.clickReturn(),false);assert.equal(gate.cleared,1);
});
test("already-ready Stripe status does not force the owner through payout setup again",async()=>{
  const gate=offerContinuation();const h=harness({href:"https://rentulo.com/nastaveni.html?didit=return",state:{status:"verified",payoutsReady:false},user:{id:"owner"},gate});
  await h.init();await h.setPayoutStatus("ready");await h.setContentHidden(false);
  assert.equal(h.elements.get("identitySettingsReturnLink").href,gate.href);
  assert.equal(h.elements.get("identitySettingsReturn").parentElement.id,"identitySettingsSection");
});
for(const suffix of ["#connectSettingsSection","?connect=return","?connect=refresh"]){
  test(`direct payout navigation and Stripe callback keep the exact saved offer: ${suffix}`,async()=>{
    const gate=offerContinuation();const h=harness({href:"https://rentulo.com/nastaveni.html"+suffix,state:{status:"verified",payoutsReady:true},user:{id:"owner"},gate});
    await h.init();assert.deepEqual(h.scrolls,[]);await h.setContentHidden(false);
    assert.equal(h.scrolls.length,1);assert.equal(h.scrolls[0].target,"payouts");
    assert.equal(h.elements.get("identitySettingsReturn").parentElement.id,"connectSettingsSection");
    assert.equal(h.elements.get("identitySettingsReturnLink").href,gate.href);
    await h.setPayoutStatus("ready");await h.show();assert.equal(h.scrolls.length,1);
  });
}


test("identity settings contain no sandbox-only customer instructions in any language", () => {
  assert.doesNotMatch(html, /identitySettingsTestNote/);
  assert.doesNotMatch(js, /identitySettingsTestNote|testNote\s*:/);
  // Removing test copy must not remove deployment isolation.
  assert.match(js, /RENTULO_DEPLOY_TARGET !== "prod"/);
  assert.match(js, /tfvgxrdjrpicgtvovehl\.supabase\.co/);
});


test("a fresh verification cannot start before an explicit choice; language change clears it",async()=>{
  const h=harness();await h.init();assert.equal(h.elements.get("identitySettingsConsent").checked,false);await h.click();assert.deepEqual(h.calls.map(x=>x.action),["status"]);await h.consent();await h.changeLanguage("sk");assert.equal(h.elements.get("identitySettingsConsent").checked,false);await h.consent();await h.click();assert.equal(h.bodies[1].language,"sk");
});
test("a saved consent permits resuming without asking a second time",async()=>{const h=harness({state:flags({status:"unfinished",consentActive:true,currentConsent:true})});await h.init();assert.equal(h.elements.get("identitySettingsConsentRow").hidden,true);assert.equal(h.elements.get("identitySettingsButton").disabled,false);await h.click();assert.deepEqual(h.bodies[1],{action:"start"});assert.deepEqual(h.redirects,[LINK]);});
test("human review is available without checking biometric consent and registers only the request",async()=>{const h=harness();await h.init();assert.equal(h.elements.get("identitySettingsManual").hidden,false);await h.privacy("manual");assert.deepEqual(h.bodies[1],{action:"manual"});assert.equal(h.status(),"Probíhá kontrola");assert.equal(h.actionHidden(),true);assert.match(h.elements.get("identitySettingsPrivacyStatus").textContent,/Žádost/);assert.deepEqual(h.redirects,[]);});
test("withdrawal remains available after successful verification and shows pending external erasure",async()=>{const h=harness({state:flags({status:"verified",consentActive:true,currentConsent:true})});await h.init();assert.equal(h.elements.get("identitySettingsWithdraw").hidden,false);await h.privacy("withdraw");assert.deepEqual(h.bodies[1],{action:"withdraw"});assert.equal(h.status(),"Ověřeno");assert.match(h.elements.get("identitySettingsPrivacyStatus").textContent,/odstranění/);});
test("pending erasure blocks new biometric flow but not human review",async()=>{const h=harness({state:flags({cleanupPending:true})});await h.init();assert.equal(h.actionHidden(),true);assert.equal(h.elements.get("identitySettingsManual").hidden,false);await h.consent();await h.click();assert.deepEqual(h.calls.map(x=>x.action),["status"]);});
test("old backend without privacy flags never enables biometric verification",async()=>{const h=harness({rawState:true,state:{status:"not_started",payoutsReady:false}});await h.init();assert.equal(h.status(),"Stav není dostupný");assert.equal(h.elements.get("identitySettingsConsentRow").hidden,true);});
