"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const ROOT = path.resolve(__dirname, "..");
const USER = { id: "owner-1", email: "owner@example.test" };
const OFFER = {
  id: "offer-1", owner_id: USER.id, name: "Vrtačka", category: "Stavba",
  description: "Původní popis", price_per_day: 150, min_rental_days: 1,
  pickup_mode: "profile", status: "active"
};
const PROFILE = { street: "Hlavní 1", city: "Praha", postal_code: "11000", country_code: "CZ" };
const read = file => fs.readFileSync(path.join(ROOT, file), "utf8");

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  return { promise, resolve, reject };
}

function element(id = "") {
  const events = new Map();
  const classes = new Set();
  return {
    id, value: "", hidden: false, disabled: false, readOnly: false,
    checked: false, dataset: {}, attributes: {}, style: {}, innerHTML: "", textContent: "",
    classList: {
      add(name) { classes.add(name); },
      remove(name) { classes.delete(name); },
      contains(name) { return classes.has(name); },
      toggle(name, enabled) {
        if (enabled === undefined) enabled = !classes.has(name);
        if (enabled) classes.add(name); else classes.delete(name);
      }
    },
    addEventListener(name, callback) {
      if (!events.has(name)) events.set(name, []);
      events.get(name).push(callback);
    },
    async emit(name, event = {}) {
      await Promise.all((events.get(name) || []).map(callback => callback(event)));
    },
    listenerCount(name) { return (events.get(name) || []).length; },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    removeAttribute(name) { delete this.attributes[name]; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    insertAdjacentElement() {}, scrollIntoView() {}, focus() {}
  };
}

function harness(page, responses = {}) {
  const html = read(page);
  const elements = new Map();
  // Start with the actual HTML attributes, including the initial hidden form.
  for (const match of html.matchAll(/<[a-z][a-z0-9-]*\b([^>]*\bid="([^"]+)"[^>]*)>/gi)) {
    const node = element(match[2]);
    node.hidden = /(?:^|\s)hidden(?:\s|$|=)/.test(match[1]);
    node.disabled = /(?:^|\s)disabled(?:\s|$|=)/.test(match[1]);
    elements.set(match[2], node);
  }
  const selectors = new Map([
    [".edit-page", element()], [".photo-file-picker", element()],
    [".photo-file-button", element()], [".site-message", element()]
  ]);
  const events = new Map();
  const calls = { offer: 0, profile: 0, blocking: 0 };
  const result = async (name, fallback) => {
    calls[name] += 1;
    return responses[name] ? responses[name]() : { data: fallback, error: null };
  };
  const context = {
    document: {
      title: "", body: { appendChild() {} },
      getElementById(id) { return elements.get(id) || null; },
      querySelector(selector) {
        return selector.startsWith("#") ? elements.get(selector.slice(1)) || null : selectors.get(selector) || null;
      },
      querySelectorAll() { return []; }, createElement() { return element(); },
      addEventListener(name, callback) {
        if (!events.has(name)) events.set(name, []);
        events.get(name).push(callback);
      }
    },
    console: { log() {}, warn() {}, error() {} },
    URLSearchParams, Date, Promise,
    RentuloOfferAccessories: {
      mount() { return { set() {}, read() { return { ok: true, items: [] }; } }; }
    },
    location: { search: "?id=offer-1", pathname: "/" + page, href: "http://example.test/" + page },
    getRentuloLanguage() { return "cs"; },
    rentuloAuthGuard: { async requireUser() { return USER; } },
    setTimeout() {}, clearTimeout() {},
    rentuloSupabase: {
      from(table) {
        const query = {
          select() { return query; }, eq() { return query; },
          single() { return result("offer", OFFER); },
          maybeSingle() { return result(table === "profiles" ? "profile" : "offer", PROFILE); }
        };
        return query;
      },
      rpc() { return result("blocking", []); }
    }
  };
  context.window = context;
  vm.createContext(context);
  vm.runInContext(read("js/utils.js"), context);
  vm.runInContext(read(page === "edit-nabidka.html" ? "js/edit-offer.js" : "js/offer-form-page.js"), context);
  return {
    context, elements, selectors, calls,
    start() { return Promise.all((events.get("DOMContentLoaded") || []).map(callback => callback())); },
    languageChanged() { (events.get("rentuloLanguageChanged") || []).forEach(callback => callback()); }
  };
}

async function settle() {
  for (let i = 0; i < 8; i++) await Promise.resolve();
}

test("edit form stays hidden until offer, profile and price-lock checks finish; repeated initialization preserves edits", async () => {
  const offer = deferred();
  const profile = deferred();
  const blocking = deferred();
  const h = harness("edit-nabidka.html", {
    offer: () => offer.promise, profile: () => profile.promise, blocking: () => blocking.promise
  });
  const content = h.elements.get("editOfferContent");
  const name = h.elements.get("edit-name");
  let ready = false;
  h.context.rentuloInitialPage.ready.then(() => { ready = true; });
  assert.equal(content.hidden, true, "HTML never exposes the empty edit form");
  const loading = h.start();
  await settle();
  h.context.rentuloInitialPage.showLoading();
  assert.equal(content.hidden, true);
  assert.equal(name.value, "");
  assert.equal(ready, false);

  offer.resolve({ data: OFFER, error: null });
  await settle();
  assert.equal(content.hidden, true);
  assert.equal(h.calls.profile, 1);
  profile.resolve({ data: PROFILE, error: null });
  await settle();
  assert.equal(content.hidden, true);
  assert.equal(ready, false);
  assert.equal(h.calls.blocking, 1);
  blocking.resolve({ data: [{ id: "reservation-1" }], error: null });
  await loading;
  await h.context.rentuloInitialPage.ready;
  assert.equal(content.hidden, false);
  assert.equal(name.value, OFFER.name);
  assert.equal(h.elements.get("edit-price").readOnly, true);
  assert.equal(h.elements.get("save-edit-button").listenerCount("click"), 1);

  name.value = "Moje rozepsaná změna";
  await h.context.initializeEditOfferPage(USER);
  h.context.rentuloInitialPage.showLoading();
  assert.equal(content.hidden, false, "late loading callback cannot hide a ready form");
  assert.equal(name.value, "Moje rozepsaná změna");
  assert.deepEqual(h.calls, { offer: 1, profile: 1, blocking: 1 });
});

for (const failingRequest of ["offer", "profile", "blocking"]) {
  test(`edit ${failingRequest} failure resolves readiness with retry and keeps the form hidden`, async () => {
    let failed = true;
    const fallback = failingRequest === "offer" ? OFFER : failingRequest === "profile" ? PROFILE : [];
    const h = harness("edit-nabidka.html", {
      [failingRequest]: async () => failed
        ? { data: null, error: new Error("Temporary outage") }
        : { data: fallback, error: null }
    });
    await h.start();
    await h.context.rentuloInitialPage.ready;
    assert.equal(h.elements.get("editOfferContent").hidden, true);
    assert.equal(h.elements.get("editOfferLoadRetry").hidden, false);
    assert.equal(h.elements.get("editOfferLoadText").dataset.i18n, "editOffer.formLoadFailed");
    assert.equal(h.elements.get("edit-name").value, "");
    failed = false;
    await h.elements.get("editOfferLoadRetry").emit("click");
    assert.equal(h.elements.get("editOfferContent").hidden, false);
    assert.equal(h.elements.get("edit-name").value, OFFER.name);
    assert.equal(h.elements.get("save-edit-button").listenerCount("click"), 1);
  });
}

test("missing and foreign offers settle initial readiness without populating an edit form", async () => {
  for (const offer of [null, { ...OFFER, owner_id: "someone-else" }]) {
    const h = harness("edit-nabidka.html", { offer: async () => ({ data: offer, error: null }) });
    await h.start();
    await h.context.rentuloInitialPage.ready;
    assert.equal(h.elements.get("edit-name").value, "");
    assert.equal(h.calls.profile, 0);
    assert.equal(h.calls.blocking, 0);
    assert.match(h.selectors.get(".edit-page").innerHTML, offer ? /Nemáte oprávnění/ : /Nabídka nenalezena/);
  }
});

test("add form binds photo and submit before a delayed profile, then reveals once without losing photo selection", async () => {
  const profile = deferred();
  const h = harness("nabidnout.html", { profile: () => profile.promise });
  const content = h.elements.get("offerFormContent");
  const fileInput = h.elements.get("toolPhoto");
  const form = h.elements.get("offerForm");
  let prevented = 0;
  let saves = 0;
  h.context.saveOffer = () => { saves++; };
  // Only the image codec is stubbed; the real change listener processes the file.
  h.context.resizeImageToDataUrl = (_file, callback) => callback("data:image/png;base64,photo");
  assert.equal(content.hidden, true);
  const loading = h.start();
  await settle();
  assert.equal(fileInput.listenerCount("change"), 1);
  assert.equal(form.listenerCount("submit"), 1);
  await form.emit("submit", { preventDefault() { prevented++; } });
  assert.equal(prevented, 1);
  assert.equal(saves, 0, "an early submit is intercepted without using incomplete profile data");
  fileInput.files = [{ name: "photo.png", type: "image/png", size: 100 }];
  await fileInput.emit("change");
  assert.equal(vm.runInContext("offerPhotoDataUrl", h.context), "data:image/png;base64,photo");
  h.context.rentuloInitialPage.showLoading();
  assert.equal(content.hidden, true);
  profile.resolve({ data: PROFILE, error: null });
  await loading;
  await h.context.rentuloInitialPage.ready;
  assert.equal(content.hidden, false);
  assert.equal(h.elements.get("profilePickupSummary").hidden, false);
  assert.equal(vm.runInContext("offerPhotoDataUrl", h.context), "data:image/png;base64,photo");
  await form.emit("submit", { preventDefault() { prevented++; } });
  assert.equal(saves, 1);
  h.elements.get("toolName").value = "Rozepsaná nabídka";
  await h.context.initializeOfferFormPage();
  h.context.rentuloInitialPage.showLoading();
  assert.equal(content.hidden, false);
  assert.equal(h.elements.get("toolName").value, "Rozepsaná nabídka");
  assert.equal(fileInput.listenerCount("change"), 1);
  assert.equal(form.listenerCount("submit"), 1);
  assert.equal(h.calls.profile, 1);
});

test("add form can retry a rejected profile request without duplicate input handlers", async () => {
  let failure = true;
  const h = harness("nabidnout.html", {
    profile: async () => {
      if (failure) throw new Error("Network request failed");
      return { data: PROFILE, error: null };
    }
  });
  await h.start();
  await h.context.rentuloInitialPage.ready;
  assert.equal(h.elements.get("offerFormContent").hidden, true);
  assert.equal(h.elements.get("offerLoadRetry").hidden, false);
  assert.equal(h.elements.get("offerLoadText").dataset.i18n, "account.load.error");
  failure = false;
  await h.elements.get("offerLoadRetry").emit("click");
  assert.equal(h.elements.get("offerFormContent").hidden, false);
  assert.equal(h.elements.get("toolPhoto").listenerCount("change"), 1);
  assert.equal(h.elements.get("offerForm").listenerCount("submit"), 1);
  assert.equal(h.elements.get("saveDraftButton").listenerCount("click"), 1);
});
