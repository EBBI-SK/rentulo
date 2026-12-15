"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const userId = "11111111-1111-4111-8111-111111111111";
const reservationId = "22222222-2222-4222-8222-222222222222";

function makeHarness(query = "?payment=success") {
  const nodes = new Map();
  let listNodes = [];
  let writes = 0;
  const events = new Map();
  const timers = [];
  const document = { activeElement: null };

  function element(id, tag = "div", attrs = "") {
    const classes = new Set((attrs.match(/class="([^"]*)"/)?.[1] || "").split(/\s+/));
    const node = {
      id, tag, isConnected: true, disabled: false, value: "", checked: false,
      hidden: /(?:^|\s)hidden(?:\s|$|=)/.test(attrs),
      type: attrs.match(/type="([^"]*)"/)?.[1] || "",
      min: attrs.match(/min="([^"]*)"/)?.[1] || "", max: "",
      textContent: "", attributes: {},
      classList: {
        contains: (name) => classes.has(name),
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
        toggle(name, on) { if (on) classes.add(name); else classes.delete(name); }
      },
      setAttribute(name, value) { this.attributes[name] = value; },
      focus() { document.activeElement = this; },
      querySelector(selector) {
        if (selector === 'input[type="date"]') return nodes.get("extension-date-" + reservationId);
        return null;
      }
    };
    nodes.set(id, node);
    return node;
  }

  const list = element("reservationsList");
  const notice = element("reservationsNotice");
  list.contains = (node) => listNodes.includes(node);
  let html = "";
  Object.defineProperty(list, "innerHTML", {
    get() { return html; },
    set(value) {
      for (const old of listNodes) {
        old.isConnected = false;
        nodes.delete(old.id);
        if (document.activeElement === old) document.activeElement = null;
      }
      listNodes = [];
      html = value;
      writes += 1;
      for (const match of value.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bid="([^"]+)"[^>]*)>/gi)) {
        listNodes.push(element(match[3], match[1], match[2]));
      }
    }
  });
  document.getElementById = (id) => nodes.get(id) || null;
  document.addEventListener = (name, callback) => events.set(name, callback);
  document.querySelectorAll = (selector) => {
    if (selector.includes(".detail-row.open")) {
      return listNodes.filter((node) => node.classList.contains("detail-row") && node.classList.contains("open"));
    }
    if (selector.includes(".reservation-extension-form")) {
      return listNodes.filter((node) => node.classList.contains("reservation-extension-form"));
    }
    if (selector.includes("input[id]")) return listNodes.filter((node) => ["input", "textarea", "select"].includes(node.tag));
    return [];
  };

  const context = {
    document, URL, URLSearchParams, Date, Promise, Map, Set,
    console: { log() {}, warn() {}, error() {} },
    location: { pathname: "/moje-rezervace.html", search: query, href: "https://rentulo.eu/moje-rezervace.html" + query },
    history: { replaceState() {} },
    sessionStorage: { getItem() { return null; }, removeItem() {} },
    localStorage: { getItem() { return null; }, removeItem() {} },
    scrollX: 0, scrollY: 210, scrollTo(x, y) { this.scrollX = x; this.scrollY = y; },
    getRentuloLanguage() { return "cs"; },
    setTimeout(callback, ms) { timers.push({ callback, ms }); return timers.length; },
    clearTimeout() {},
    rentuloAuthGuard: { async requireUser() { return { id: userId }; } },
    rentuloSupabase: { async rpc(name) {
      assert.equal(name, "get_my_reservation_extensions");
      return { data: [], error: null };
    } },
    invalidateRentuloReservationsData() {},
    async refreshRentuloNotificationBadge() {},
    __error: null, __hold: null,
    __rows: [{
      id: reservationId, renter_id: userId, owner_id: "33333333-3333-4333-8333-333333333333",
      offer_name: "Pila", status: "picked_up", start_date: "2030-01-15", end_date: "2030-01-16",
      pickup_time: "10:00", total_price: 150, price_per_day: 150, created_at: "2026-12-15T10:00:00Z"
    }]
  };
  context.getRentuloReservationsData = async () => {
    if (context.__hold) await context.__hold;
    return { data: context.__rows, error: context.__error };
  };
  context.window = context;
  vm.createContext(context);
  for (const file of ["utils.js", "reservation-status.js", "reservations.js", "reservation-extension-ui.js", "reservations-page.js"]) {
    vm.runInContext(fs.readFileSync(path.join(root, "js", file), "utf8"), context, { filename: file });
  }
  const run = (source) => vm.runInContext(source, context);
  return {
    context, list, notice, nodes, timers, run,
    get writes() { return writes; },
    init: () => run("initializeReservationsPage()"),
    poll: () => run(`pollStripeReturnVerification({ id: "${userId}" })`),
    openDraft() {
      run(`openRentalExtensionForm("${reservationId}")`);
      nodes.get("extension-date-" + reservationId).value = "2030-01-20";
    }
  };
}

test("unchanged payment polling retains the actual detail, draft and focused input nodes", async () => {
  const h = makeHarness();
  await h.init();
  h.openDraft();
  const detail = h.nodes.get("reservation-detail-" + reservationId);
  const input = h.nodes.get("extension-date-" + reservationId);
  const writes = h.writes;
  await h.poll();
  assert.equal(h.writes, writes, "the same server state must not replace the list");
  assert.equal(h.nodes.get(detail.id), detail);
  assert.equal(detail.classList.contains("open"), true);
  assert.equal(h.context.document.activeElement, input);
  assert.equal(input.value, "2030-01-20");
});

test("a changed reservation restores open extension form, draft, focus and scroll", async () => {
  const h = makeHarness();
  await h.init();
  h.openDraft();
  const oldInput = h.nodes.get("extension-date-" + reservationId);
  h.context.__rows[0].offer_name = "Aktualizovaná pila";
  await h.poll();
  const input = h.nodes.get(oldInput.id);
  assert.notEqual(input, oldInput);
  assert.match(h.list.innerHTML, /Aktualizovaná pila/);
  assert.equal(h.nodes.get("reservation-detail-" + reservationId).classList.contains("open"), true);
  assert.equal(h.nodes.get("extension-form-" + reservationId).hidden, false);
  assert.equal(input.value, "2030-01-20");
  assert.equal(h.context.document.activeElement, input);
  assert.equal(h.context.scrollY, 210);
});

test("extension payment polling keeps existing content throughout a delayed check", async () => {
  const h = makeHarness("?extension_payment=success");
  await h.init();
  h.openDraft();
  const input = h.nodes.get("extension-date-" + reservationId);
  const writes = h.writes;
  let release;
  h.context.__hold = new Promise((resolve) => { release = resolve; });
  const callback = h.timers.find((timer) => timer.ms === 2000).callback;
  const refresh = callback();
  await Promise.resolve();
  assert.equal(h.writes, writes, "a background check must not show a new loading screen");
  assert.equal(input.isConnected, true);
  release();
  await refresh;
  assert.equal(h.writes, writes);
  assert.equal(h.nodes.get(input.id), input);
  assert.equal(input.value, "2030-01-20");
});

test("failed background refresh retains records and does not report successful server verification", async () => {
  const h = makeHarness();
  await h.init();
  h.openDraft();
  const input = h.nodes.get("extension-date-" + reservationId);
  const writes = h.writes;
  h.context.__error = { message: "Temporary outage" };
  const refreshed = await h.run("retryLoadReservations({ background: true })");
  assert.equal(refreshed, false);
  assert.equal(h.writes, writes);
  assert.equal(h.nodes.get(input.id), input);
  assert.equal(h.run("reservationsLoadState"), "ready");
  assert.equal(h.run("supabaseReservations.length"), 1);
});

test("a server change that removes an action cannot restore a stale extension form", async () => {
  const h = makeHarness();
  await h.init();
  h.openDraft();
  h.context.__rows[0].status = "returned";
  await h.poll();
  assert.equal(h.nodes.has("extension-form-" + reservationId), false);
  assert.equal(h.nodes.has("extension-date-" + reservationId), false);
});

test("a new minimum extension date is respected when preserving a draft", async () => {
  const h = makeHarness();
  await h.init();
  h.openDraft();
  h.context.__rows[0].end_date = "2030-01-22";
  await h.poll();
  const input = h.nodes.get("extension-date-" + reservationId);
  assert.equal(input.min, "2030-01-23");
  assert.equal(input.value, "", "an old draft before the new allowed minimum must not be restored");
});
