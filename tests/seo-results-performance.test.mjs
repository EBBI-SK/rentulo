import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const source = readFileSync(path.join(root, 'js/results-page.js'), 'utf8');
const photo = 'https://example.supabase.co/storage/v1/object/public/offer-photos/drill.jpg';
const offers = [
  { id: 'offer-a', owner_id: 'owner-a', name: 'Vrtačka', category: 'Stavba', city: 'Zlín', price_per_day: 250, status: 'active', photo_url: photo },
  { id: 'offer-b', owner_id: 'owner-b', name: 'Bruska', category: 'Stavba', city: 'Brno', price_per_day: 150, status: 'active', photo_url: photo }
];

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}

function createPage(ratingResponse, offerResponse = null) {
  const listeners = new Map();
  const warnings = [];
  const elements = new Map();
  const element = () => ({
    value: '', min: '', textContent: '', dataset: {}, hidden: false, open: false,
    classList: { toggle() {}, add() {}, remove() {} },
    events: {}, addEventListener(name, callback) { this.events[name] = callback; },
    contains() { return false; }, querySelector() { return null; }
  });
  const decode = value => String(value).replaceAll('&amp;', '&').replaceAll('&quot;', '"');
  function parseCard(html) {
    const ratings = [...html.matchAll(/<strong data-owner-rating-id="([^"]*)">([^<]*)<\/strong>/g)]
      .map(match => ({ ownerId: match[1], textContent: match[2],
        getAttribute(name) { return name === 'data-owner-rating-id' ? this.ownerId : null; }
      }));
    const link = { href: decode(html.match(/class="result-button" href="([^"]*)"/)?.[1] || ''),
      getAttribute() { return this.href; }, setAttribute(_name, value) { this.href = value; } };
    const imageHtml = html.match(/<img\b[^>]*>/)?.[0];
    const image = imageHtml ? {
      attrs: Object.fromEntries([...imageHtml.matchAll(/([\w-]+)="([^"]*)"/g)].map(match => [match[1], decode(match[2])])),
      getAttribute(name) { return this.attrs[name] ?? null; },
      setAttribute(name, value) { this.attrs[name] = value; },
      removeAttribute(name) { delete this.attrs[name]; }
    } : null;
    return {
      html, ratings, parentNode: null, attrs: {},
      setAttribute(name, value) { this.attrs[name] = value; },
      getAttribute(name) { return this.attrs[name] ?? null; },
      querySelector(selector) { return selector === '.result-button' ? link : selector === '.result-image img' ? image : null; },
      remove() {
        if (!this.parentNode) return;
        const parent = this.parentNode;
        parent.children.splice(parent.children.indexOf(this), 1);
        this.parentNode = null;
        parent.syncRatings();
      }
    };
  }
  const list = {
    writes: 0, ratings: [], children: [], attrs: {}, _html: '', events: {},
    get innerHTML() { return this.children.length ? this.children.map(node => node.html).join('') : this._html; },
    set innerHTML(html) {
      this._html = html;
      this.writes++;
      this.children = [...html.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/g)].map(match => parseCard(match[0]));
      this.children.forEach(node => { node.parentNode = this; });
      this.syncRatings();
    },
    syncRatings() { this.ratings = this.children.flatMap(node => node.ratings); },
    setAttribute(name, value) { this.attrs[name] = value; },
    getAttribute(name) { return this.attrs[name] ?? null; },
    removeAttribute(name) { delete this.attrs[name]; },
    addEventListener(name, callback) { this.events[name] = callback; },
    insertBefore(node, before) {
      node.remove();
      const index = before ? this.children.indexOf(before) : this.children.length;
      this.children.splice(index, 0, node);
      node.parentNode = this;
      this.syncRatings();
    },
    querySelectorAll(selector) {
      if (selector === '.result-card') return this.children;
      assert.equal(selector, '[data-owner-rating-id]');
      return this.ratings;
    }
  };
  elements.set('resultsList', list);
  const context = {
    console: { warn: (message) => warnings.push(message), error() {} },
    URLSearchParams,
    localStorage: { removeItem() {} },
    normalizeText: (value) => String(value || '').toLocaleLowerCase('cs-CZ').normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
    getOfferName: (offer) => offer.name,
    getOfferPrice: (offer) => offer.pricePerDay || offer.price_per_day,
    escapeHtml: (value) => String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])),
    getSupabaseClient: () => ({
      from(name) {
        if (name === 'public_offers') {
          return { select() { return { async order() { return offerResponse ? offerResponse.promise : { data: offers, error: null }; } }; } };
        }
        assert.equal(name, 'user_rating_summary');
        return { select() { return { in() { return ratingResponse.promise; } }; } };
      }
    }),
    document: {
      createElement(tag) {
        assert.equal(tag, 'template');
        return { content: {}, set innerHTML(html) { this.content.firstElementChild = parseCard(html); } };
      },
      getElementById(id) {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
      },
      querySelector() { return null; },
      addEventListener(name, callback) { listeners.set(name, callback); }
    },
    window: {
      location: { search: '', pathname: '/vysledky.html' },
      history: { replaceState() {} },
      getRentuloLanguage() { return 'cs'; }
    }
  };
  vm.createContext(context);
  vm.runInContext(source, context, { filename: 'results-page.js' });
  return { context, list, elements, warnings, listeners };
}

async function startPage(page) {
  const initialization = vm.runInContext('initializeResultsPage()', page.context);
  // Let the already-resolved offers and GPS promises settle, but leave ratings pending.
  await new Promise((resolve) => setImmediate(resolve));
  return { initialization };
}

test('19C4: offers and first-priority image render before owner ratings, then only rating text changes', async () => {
  const ratingResponse = deferred();
  const page = createPage(ratingResponse);
  const { initialization } = await startPage(page);

  assert.match(page.list.innerHTML, /Vrtačka/);
  assert.match(page.list.innerHTML, /loading="eager" fetchpriority="high"/);
  assert.match(page.list.innerHTML, /loading="lazy"/);
  assert.equal(page.list.ratings.length, 2);
  assert.ok(page.list.ratings.every((node) => node.textContent === 'Zatím bez hodnocení'));

  // A filter can change the visible cards while the rating request is still pending.
  page.elements.get('results-search-what').value = 'bruska';
  await vm.runInContext('renderResults()', page.context);
  assert.match(page.list.innerHTML, /Bruska/);
  assert.doesNotMatch(page.list.innerHTML, /Vrtačka/);
  const visibleRatings = page.list.ratings;
  const writesBeforeRatings = page.list.writes;
  const htmlBeforeRatings = page.list.innerHTML;

  ratingResponse.resolve({ data: [
    { user_id: 'owner-a', average_rating: 5, rating_count: 2 },
    { user_id: 'owner-b', average_rating: 4.5, rating_count: 3 }
  ], error: null });
  await initialization;

  assert.equal(page.list.writes, writesBeforeRatings, 'Ratings must not rebuild cards or reload photos');
  assert.equal(page.list.innerHTML, htmlBeforeRatings);
  assert.equal(page.list.ratings, visibleRatings, 'The already-rendered card elements must stay mounted');
  assert.match(page.list.ratings[0].textContent, /4,5 \/ 5 \(3 hodnocení\)/);

  // Subsequent filtering uses cached ratings even on cards that were not visible at response time.
  page.elements.get('results-search-what').value = 'vrtačka';
  await vm.runInContext('renderResults()', page.context);
  assert.match(page.list.ratings[0].textContent, /5 \/ 5 \(2 hodnocení\)/);
  assert.deepEqual(page.warnings, []);
});

test('19C4: failed ratings request does not prevent visible offers and their images', async () => {
  const ratingResponse = deferred();
  const page = createPage(ratingResponse);
  const { initialization } = await startPage(page);
  const writesBeforeRatings = page.list.writes;
  ratingResponse.reject(new Error('Network temporarily unavailable'));
  await initialization;
  assert.match(page.list.innerHTML, /Vrtačka/);
  assert.match(page.list.innerHTML, /<img src=/);
  assert.equal(page.list.writes, writesBeforeRatings);
  assert.equal(page.warnings.length, 1);
});


test('initial results wait for language and data, ignore the initial language event and reveal once before ratings', async () => {
  const ratings = deferred();
  const language = deferred();
  const response = deferred();
  const page = createPage(ratings, response);
  page.context.window.rentuloInitialLanguageReady = language.promise;
  page.context.window.getRentuloLanguage = () => 'sk';
  page.context.window.rentuloTranslate = key => ({ 'results.pricePerDay': 'Cena za deň', 'results.viewDetail': 'Zobraziť detail' })[key] || key;
  const { initialization } = await startPage(page);
  let ready = false;
  page.context.window.rentuloInitialPage.ready.then(() => { ready = true; });
  response.resolve({ data: offers, error: null });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(page.list.writes, 0);
  assert.equal(ready, false);
  page.listeners.get('rentuloLanguageChanged')();
  assert.equal(page.list.writes, 0);
  language.resolve();
  await page.context.window.rentuloInitialPage.ready;
  assert.equal(page.list.writes, 1);
  assert.match(page.list.innerHTML, /Cena za deň/);
  assert.match(page.list.innerHTML, /Zobraziť detail/);
  ratings.resolve({ data: [], error: null });
  await initialization;
  assert.equal(page.list.writes, 1);
});

test('slow results use a translated loading state and then render the live cards once', async () => {
  const ratings = deferred();
  const response = deferred();
  const page = createPage(ratings, response);
  page.context.window.getRentuloLanguage = () => 'en';
  page.context.window.rentuloTranslate = key => ({ 'results.empty.loadingTitle': 'Loading offers...', 'results.viewDetail': 'View detail' })[key] || key;
  const { initialization } = await startPage(page);
  page.context.window.rentuloInitialPage.showLoading();
  assert.match(page.list.innerHTML, /Loading offers/);
  response.resolve({ data: offers, error: null });
  await page.context.window.rentuloInitialPage.ready;
  assert.match(page.list.innerHTML, /View detail/);
  assert.equal(page.list.writes, 2);
  ratings.resolve({ data: [], error: null });
  await initialization;
  assert.equal(page.list.writes, 2);
});

test('rejected initial offer request settles the visibility gate with an error view', async () => {
  const ratings = deferred();
  const response = deferred();
  const page = createPage(ratings, response);
  const { initialization } = await startPage(page);
  response.reject(new Error('Network failed'));
  await page.context.window.rentuloInitialPage.ready;
  assert.match(page.list.innerHTML, /Nabídky se nepodařilo načíst/);
  await initialization;
  assert.equal(page.list.writes, 1);
});

test('unchanged search and matching cards preserve DOM identity and photos', async () => {
  const ratings = deferred();
  const page = createPage(ratings);
  const { initialization } = await startPage(page);
  ratings.resolve({ data: [], error: null });
  await initialization;
  const first = page.list.children[0];
  const second = page.list.children[1];
  const secondImage = second.querySelector('.result-image img');
  assert.equal(first.querySelector('.result-image img').getAttribute('loading'), 'eager');
  assert.equal(secondImage.getAttribute('loading'), 'lazy');
  const writes = page.list.writes;
  await vm.runInContext('renderResults()', page.context);
  assert.equal(page.list.writes, writes);
  assert.equal(page.list.children[0], first);
  assert.equal(page.list.children[1], second);
  page.elements.get('results-search-what').value = 'bruska';
  await vm.runInContext('renderResults()', page.context);
  assert.equal(page.list.children.length, 1);
  assert.equal(page.list.children[0], second, 'The surviving card/image is moved, not recreated');
  assert.equal(second.querySelector('.result-image img'), secondImage);
  assert.equal(secondImage.getAttribute('loading'), 'eager', 'The newly first visible image becomes eager');
  assert.equal(secondImage.getAttribute('fetchpriority'), 'high');
  page.elements.get('results-search-what').value = '';
  await vm.runInContext('renderResults()', page.context);
  assert.equal(page.list.children[1], second);
  assert.equal(secondImage.getAttribute('loading'), 'lazy', 'Remaining images are lazy again after reordering');
  assert.equal(secondImage.getAttribute('fetchpriority'), null);
});

test('date checks keep previous cards visible but inert until the latest validated result', async () => {
  const ratings = deferred();
  const page = createPage(ratings);
  const { initialization } = await startPage(page);
  ratings.resolve({ data: [], error: null });
  await initialization;
  const first = page.list.children[0];
  const oldHtml = page.list.innerHTML;
  const availability = deferred();
  page.context.getSupabaseClient = () => ({ rpc() { return availability.promise; } });
  page.elements.get('results-date-from').value = '2035-12-01';
  page.elements.get('results-date-to').value = '2035-12-04';
  const pending = vm.runInContext('renderResults()', page.context);
  assert.equal(page.list.innerHTML, oldHtml, 'Pending availability does not collapse the list');
  assert.equal(page.list.inert, true);
  assert.equal(page.list.getAttribute('aria-busy'), 'true');
  let blocked = false;
  page.list.events.click.call(page.list, { preventDefault() { blocked = true; }, stopPropagation() {} });
  assert.equal(blocked, true, 'Old detail actions are disabled while their new dates are unverified');
  availability.resolve({ data: [{ offer_id: 'offer-a' }], error: null });
  await pending;
  assert.equal(page.list.children.length, 1);
  assert.equal(page.list.children[0], first, 'Only the date handoff changes on the retained card');
  assert.match(first.querySelector('.result-button').getAttribute('href'), /od=2035-12-01&do=2035-12-04/);
  assert.equal(page.list.inert, false);
  assert.equal(page.list.getAttribute('data-results-stale'), null);
});

test('failed or superseded date checks cannot re-enable stale card actions', async () => {
  const ratings = deferred();
  const page = createPage(ratings);
  const { initialization } = await startPage(page);
  ratings.resolve({ data: [], error: null });
  await initialization;
  const cards = [...page.list.children];
  const old = deferred();
  const current = deferred();
  let requests = 0;
  page.context.getSupabaseClient = () => ({ rpc() { return ++requests === 1 ? old.promise : current.promise; } });
  page.elements.get('results-date-from').value = '2035-12-01';
  page.elements.get('results-date-to').value = '2035-12-04';
  const firstRequest = vm.runInContext('renderResults()', page.context);
  page.elements.get('results-date-to').value = '2035-12-05';
  const latestRequest = vm.runInContext('renderResults()', page.context);
  old.resolve({ data: [{ offer_id: 'offer-a' }], error: null });
  await firstRequest;
  assert.equal(page.list.inert, true);
  assert.deepEqual(page.list.children, cards);
  current.resolve({ data: null, error: new Error('Temporary outage') });
  await latestRequest;
  assert.equal(page.list.inert, true);
  assert.equal(page.list.getAttribute('aria-busy'), 'false');
  assert.deepEqual(page.list.children, cards);
  page.elements.get('results-date-from').value = '';
  page.elements.get('results-date-to').value = '';
  await vm.runInContext('renderResults()', page.context);
  assert.equal(page.list.inert, false, 'Clearing the date filter restores valid undated results');
});

test('choosing only one date invalidates a pending request without clearing its visible cards', async () => {
  const ratings = deferred();
  const page = createPage(ratings);
  const { initialization } = await startPage(page);
  ratings.resolve({ data: [], error: null });
  await initialization;
  const cards = [...page.list.children];
  const availability = deferred();
  page.context.getSupabaseClient = () => ({ rpc() { return availability.promise; } });
  page.elements.get('results-date-from').value = '2035-12-01';
  page.elements.get('results-date-to').value = '2035-12-04';
  const pending = vm.runInContext('renderResults()', page.context);
  const to = page.elements.get('results-date-to');
  to.value = '';
  to.events.change();
  availability.resolve({ data: [{ offer_id: 'offer-a' }], error: null });
  await pending;
  assert.deepEqual(page.list.children, cards);
  assert.equal(page.list.inert, true, 'An old success must not unlock an incomplete new date range');
  assert.equal(page.list.getAttribute('aria-busy'), 'false');
});
