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
const hrefs = ['index.html', 'moje-rezervace.html', 'nabidnout.html', 'moje-nabidky.html', 'nastaveni.html'];
const active = { 'index.html': 'search', 'vysledky.html': 'search', 'detail.html': 'search', 'moje-rezervace.html': 'reservations', 'nabidnout.html': 'add', 'moje-nabidky.html': 'offers', 'edit-nabidka.html': 'offers', 'nastaveni.html': 'account', 'historie.html': 'account' };
function element() {
  const node = { dataset: {}, attrs: {}, children: [], classes: new Set(), textContent: '', label: {textContent: ''} };
  node.classList = { add: name => node.classes.add(name) };
  node.setAttribute = (key, value) => node.attrs[key] = value;
  node.appendChild = child => node.children.push(child);
  node.prepend = child => node.children.unshift(child);
  node.querySelectorAll = () => node.children;
  node.querySelector = () => node.label;
  return node;
}
for (const page of pages) {
  const html = readFileSync(join(output, page), 'utf8');
  const back = /<a\b[^>]*data-rentulo-back="true"/i.test(html) ? element() : null;
  const main = element();
  const body = element();
  let language = 'cs';
  const listeners = {};
  const doc = {
    documentElement: { dataset: {rentuloMobilePage: page}, lang: 'cs' }, body,
    createElement: element,
    getElementById: id => body.children.find(n => n.id === id),
    querySelector: selector => selector === 'main' ? main : back,
    addEventListener: (name, fn) => listeners[name] = fn
  };
  runInNewContext(source, {document: doc, window: {getRentuloLanguage: () => language, addEventListener() {}}}, {timeout: 1000});
  const nav = doc.getElementById('rentuloMobileTabs');
  assert.equal(Boolean(nav), !auth.has(page), page);
  if (nav) {
    assert.deepEqual(nav.children.map(n => n.href), hrefs, page);
    assert.deepEqual(nav.children.filter(n => n.attrs['aria-current'] === 'page').map(n => n.dataset.mobileTab), active[page] ? [active[page]] : [], page);
    for (const [lang, expected] of Object.entries(labels)) {
      language = lang;
      listeners.rentuloLanguageChanged();
      assert.deepEqual(nav.children.map(n => n.label.textContent), expected, `${page} ${lang}`);
      assert.ok(nav.attrs['aria-label']);
    }
  }
  if (page !== 'index.html') {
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
console.log(`PASS: navigation DOM contract on ${pages.length} pages, 5 languages, active tabs and back links (simulated DOM, not device test)`);
