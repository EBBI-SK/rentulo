import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

// Deterministic isolated DOM contract test. No network, credentials or native SDK.
const mobile = fileURLToPath(new URL('.', import.meta.url));
const source = readFileSync(join(mobile, 'ui', 'navigation.js'), 'utf8');
const output = join(mobile, 'www');
const pages = readdirSync(output).filter(name => name.endsWith('.html'));
const auth = new Set(['prihlaseni.html', 'registrace.html', 'obnova-hesla.html', 'ucet-vytvoren.html']);
const labels = {
  cs: ['Hledat', 'Rezervace', 'Přidat', 'Nabídky', 'Účet'],
  sk: ['Hľadať', 'Rezervácie', 'Pridať', 'Ponuky', 'Účet'],
  en: ['Search', 'Bookings', 'Add', 'Listings', 'Account'],
  de: ['Suche', 'Buchungen', 'Hinzufügen', 'Angebote', 'Konto'],
  pl: ['Szukaj', 'Rezerwacje', 'Dodaj', 'Oferty', 'Konto']
};
const hrefs = ['index.html', 'moje-rezervace.html', 'nabidnout.html', 'moje-nabidky.html', 'ucet-mobile.html'];
const active = { 'index.html': 'search', 'vysledky.html': 'search', 'detail.html': 'search', 'moje-rezervace.html': 'reservations', 'nabidnout.html': 'add', 'moje-nabidky.html': 'offers', 'edit-nabidka.html': 'offers', 'nastaveni.html': 'account', 'historie.html': 'account', 'ucet-mobile.html': 'account', 'jak-to-funguje.html': 'account', 'kontakt.html': 'account', 'obchodni-podminky.html': 'account', 'ochrana-osobnich-udaju.html': 'account', 'zkusenosti.html': 'account' };
function element() {
  const node = { dataset: {}, attrs: {}, children: [], classes: new Set(), textContent: '', label: {textContent: ''}, count: {textContent:'', hidden:true} };
  node.classList = { add: name => node.classes.add(name) };
  node.setAttribute = (key, value) => node.attrs[key] = value;
  node.appendChild = child => node.children.push(child);
  node.prepend = child => node.children.unshift(child);
  node.querySelectorAll = () => node.children;
  node.querySelector = selector => selector === '.rentulo-mobile-tab-count' ? node.count : node.label;
  return node;
}
for (const page of pages) {
  const html = readFileSync(join(output, page), 'utf8');
  const back = /<a\b[^>]*data-rentulo-back="true"/i.test(html) ? element() : null;
  const main = element();
  const body = element();
  let language = 'cs';
  let signedIn = true;
  let resolveAuth;
  const initialAuth = new Promise(resolve => { resolveAuth = resolve; });
  let authCalls = 0;
  const listeners = {};
  const doc = {
    documentElement: { dataset: {rentuloMobilePage: page}, lang: 'cs' }, body,
    createElement: element,
    getElementById: id => body.children.find(n => n.id === id),
    querySelector: selector => selector === 'main' ? main : back,
    addEventListener: (name, fn) => listeners[name] = fn
  };
  const win = {getRentuloLanguage: () => language, addEventListener(name, fn) { listeners[name]=fn; }, rentuloAccountNotificationCounts: {offers: 2, reservations: 3}};
  runInNewContext(source, {document: doc, window: win,
    navGetVerifiedUser: () => { authCalls++; return initialAuth; },
    navIsLoggedIn: () => signedIn
  }, {timeout: 1000});
  const legal = ['obchodni-podminky.html', 'ochrana-osobnich-udaju.html'].includes(page);
  assert.equal(authCalls, legal ? 1 : 0, `${page}: only legal pages use cached auth`);
  const guest = () => doc.documentElement.dataset.rentuloLegalGuest;
  assert.equal(guest(), undefined, `${page}: no flash during initial auth`);
  listeners.rentuloMobileAccountCountsChanged();
  assert.equal(guest(), undefined, `${page}: pending auth not treated as guest`);
  resolveAuth();
  await initialAuth;
  await Promise.resolve();
  assert.equal(guest(), undefined, `${page}: signed in`);
  signedIn = false;
  listeners.rentuloMobileAccountCountsChanged();
  assert.equal(guest(), legal ? 'true' : undefined, `${page}: signed out`);
  listeners.rentuloLanguageChanged();
  assert.equal(guest(), legal ? 'true' : undefined, `${page}: language change`);
  signedIn = true;
  listeners.rentuloMobileAccountCountsChanged();
  assert.equal(guest(), undefined, `${page}: signed in again`);
  signedIn = false;
  listeners.pageshow();
  assert.equal(guest(), legal ? 'true' : undefined, `${page}: restored guest page`);
  signedIn = true;
  listeners.pageshow();
  assert.equal(guest(), undefined, `${page}: restored signed-in page`);
  assert.equal(authCalls, legal ? 1 : 0, `${page}: no repeated auth lookup`);
  const nav = doc.getElementById('rentuloMobileTabs');
  assert.equal(Boolean(nav), !auth.has(page), page);
  if (nav) {
    assert.deepEqual(nav.children.map(n => n.href), hrefs, page);
    assert.equal(nav.children[1].count.textContent, '3');
    assert.equal(nav.children[3].count.textContent, '2');
    assert.equal(nav.children[0].count.hidden, true);
    win.rentuloAccountNotificationCounts = {}; listeners.rentuloMobileAccountCountsChanged();
    assert.ok(nav.children.every(n=>n.count.hidden));
    assert.deepEqual(nav.children.filter(n => n.attrs['aria-current'] === 'page').map(n => n.dataset.mobileTab), active[page] ? [active[page]] : [], page);
    for (const [lang, expected] of Object.entries(labels)) {
      language = lang;
      listeners.rentuloLanguageChanged();
      assert.deepEqual(nav.children.map(n => n.label.textContent), expected, `${page} ${lang}`);
      assert.ok(nav.attrs['aria-label']);
    }
  }
  if (page !== 'index.html' && page !== 'ucet-mobile.html') {
    if (back) assert.ok(back.classes.has('rentulo-mobile-back'), page);
    else if (auth.has(page)) {
      assert.equal(main.children.length, 1, page);
      assert.ok(main.children[0].classes.has('rentulo-mobile-back'), page);
      assert.equal(main.children[0].href, ['obnova-hesla.html', 'ucet-vytvoren.html'].includes(page) ? 'prihlaseni.html' : 'index.html', page);
      language = 'sk'; listeners.rentuloLanguageChanged();
      assert.equal(main.children[0].textContent, '← Späť');
    } else assert.fail(`Missing original back link: ${page}`);
  }
}
console.log(`PASS: navigation DOM contract on ${pages.length} pages, 5 languages, active tabs, back links and legal registration visibility (simulated DOM, not device test)`);
