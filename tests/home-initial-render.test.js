'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/home-page.js'), 'utf8');
const defer = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

function node() {
  return {
    children: [], attrs: {}, hidden: true, textContent: '', parentNode: null,
    setAttribute(name, value) { this.attrs[name] = String(value); },
    getAttribute(name) { return this.attrs[name] ?? null; },
    removeAttribute(name) { delete this.attrs[name]; },
    addEventListener() {},
    appendChild(child) { child.parentNode = this; this.children.push(child); },
    append(...children) { children.forEach(child => this.appendChild(child)); },
    replaceChildren() { this.children = []; this.textContent = ''; },
    remove() {
      if (this.parentNode) this.parentNode.children.splice(this.parentNode.children.indexOf(this), 1);
      this.parentNode = null;
    },
    insertBefore(child, before) {
      child.remove();
      this.children.splice(before ? this.children.indexOf(before) : this.children.length, 0, child);
      child.parentNode = this;
    },
    get firstChild() { return this.children[0]; }
  };
}

function page() {
  const offers = defer(), reviews = defer(), language = defer();
  const ids = ['homeMapPreviews', 'homeMapStatus', 'homeMapEmptyStatus', 'homePlatformReviews',
    'homePlatformReviewsHeading', 'homePlatformReviewsAverage', 'homePlatformReviewsCount',
    'homePlatformReviewsLatest', 'homePlatformReviewsLink'];
  const elements = Object.fromEntries(ids.map(id => [id, node()]));
  elements.homePlatformReviewsLink.appendChild(node());
  const context = {
    console: { warn() {}, error() {} }, URLSearchParams, navigator: {},
    localStorage: { removeItem() {} },
    getRentuloLanguage: () => 'cs',
    getSupabaseClient: () => ({
      rpc: name => name === 'get_public_map_offers' ? offers.promise : reviews.promise,
      from() { return { select() { return { in: async () => ({ data: [] }) }; } }; }
    }),
    window: {
      history: { state: null }, location: { hash: '' }, setTimeout() {},
      rentuloInitialLanguageReady: language.promise,
      L: {
        divIcon() { return {}; },
        marker() { return { addTo() { return this; }, bindPopup() {}, on() {} }; }
      }
    },
    document: {
      addEventListener() {}, querySelectorAll: () => [], querySelector: () => null,
      getElementById: id => elements[id] || null, createElement: node
    }
  };
  vm.createContext(context);
  vm.runInContext(source, context);
  vm.runInContext(`homeMap = { setView() {}, fitBounds() {}, invalidateSize() {},
    getBounds() { return { contains() { return true; } }; } };
    homeMapLayer = { clearLayers() {} };`, context);
  return { context, elements, offers, reviews, language,
    start: () => vm.runInContext('initializeHomePage()', context) };
}

const oneOffer = { id: 'one', name: 'Pila', city: 'Praha', price_per_day: 100,
  owner_id: 'owner', map_latitude: 50, map_longitude: 14, created_at: '2026-12-01' };
const review = { rating_count: 1, rating_average: 5, latest_name: 'Jana N.', latest_comment: 'Dobrá zkušenost.' };

test('homepage initial gate includes map previews, selected language and optional reviews', async () => {
  const p = page();
  let ready = false;
  p.context.window.rentuloInitialPage.ready.then(() => { ready = true; });
  const start = p.start();
  p.offers.resolve({ data: [oneOffer], error: null });
  p.language.resolve();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ready, false, 'Late reviews must settle before the first normal reveal');
  p.reviews.resolve({ data: [review], error: null });
  await start;
  assert.equal(ready, true);
  assert.equal(p.elements.homeMapPreviews.hidden, false);
  assert.equal(p.elements.homeMapPreviews.children.length, 1);
  assert.equal(p.elements.homePlatformReviews.hidden, false);
  assert.equal(p.elements.homeMapPreviews.getAttribute('data-home-initial-reserved'), null);
});

test('slow homepage loading fills reserved existing sections without adding another layer', async () => {
  const p = page();
  const start = p.start();
  p.context.window.rentuloInitialPage.showLoading();
  for (const id of ['homeMapPreviews', 'homePlatformReviews']) {
    assert.equal(p.elements[id].hidden, false, 'The slot occupies its space during loading');
    assert.equal(p.elements[id].getAttribute('data-home-reserved-empty'), 'true');
    assert.equal(p.elements[id].getAttribute('aria-hidden'), 'true', 'No invented offers/ratings are exposed');
  }
  p.offers.resolve({ data: [oneOffer], error: null });
  p.reviews.resolve({ data: [review], error: null });
  p.language.resolve();
  await start;
  for (const id of ['homeMapPreviews', 'homePlatformReviews']) {
    assert.equal(p.elements[id].getAttribute('data-home-initial-reserved'), 'true');
    assert.equal(p.elements[id].getAttribute('data-home-reserved-empty'), 'false');
    assert.equal(p.elements[id].getAttribute('aria-hidden'), null);
  }
});

test('homepage gate also settles on backend failure and keeps slow reserved slots stable', async () => {
  const p = page();
  const start = p.start();
  p.context.window.rentuloInitialPage.showLoading();
  p.offers.reject(new Error('Offline'));
  p.reviews.reject(new Error('Offline'));
  p.language.resolve();
  await start;
  await p.context.window.rentuloInitialPage.ready;
  for (const id of ['homeMapPreviews', 'homePlatformReviews']) {
    assert.equal(p.elements[id].hidden, false);
    assert.equal(p.elements[id].getAttribute('data-home-reserved-empty'), 'true');
    assert.equal(p.elements[id].getAttribute('aria-busy'), 'false');
  }
});
