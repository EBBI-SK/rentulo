import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const mobile = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('..', import.meta.url));
const output = join(mobile, 'www');
const config = JSON.parse(readFileSync(join(mobile, 'capacitor.config.json'), 'utf8'));
assert.equal(config.appId, 'com.rentulo.app.test');
assert.equal(config.appName, 'Rentulo TEST');
assert.equal(config.webDir, 'www');
assert.equal(config.server, undefined, 'No remote webview or custom navigation');
const pkg = JSON.parse(readFileSync(join(mobile, 'package.json'), 'utf8'));
for (const name of ['core', 'android', 'ios']) {
  assert.equal(pkg.dependencies[`@capacitor/${name}`], '8.6.3');
}
assert.equal(pkg.devDependencies['@capacitor/cli'], '8.6.3');
const sourcePages = readdirSync(root).filter(name => name.endsWith('.html')).sort();
const builtPages = readdirSync(output).filter(name => name.endsWith('.html')).sort();
assert.deepEqual(builtPages, [...sourcePages, 'ucet-mobile.html'].sort(), 'All existing pages and dedicated app account must be packaged');
for (const page of builtPages) {
  assert.match(readFileSync(join(output, page), 'utf8'), /<head\b[^>]*>/i, page);
}
const authPages = new Set(['prihlaseni.html', 'registrace.html', 'obnova-hesla.html', 'ucet-vytvoren.html']);
function removeMobileShell(html) {
  return html.replace(/ data-rentulo-mobile-page="[^"]+"(?: data-rentulo-mobile-tabs)?/, '')
    .replace(', viewport-fit=cover', '')
    .replace(/(<nav\b[^>]*\bid="mainNav"[^>]*) hidden>/i, '$1>')
    .replace('  <link rel="stylesheet" href="css/mobile-navigation.css" />\n', '')
    .replace('  <script src="js/mobile-navigation.js"></script>\n', '');
}
for (const page of builtPages) {
  const html = readFileSync(join(output, page), 'utf8');
  assert.ok(html.includes(`data-rentulo-mobile-page="${page}"`), page);
  assert.equal(html.includes(' data-rentulo-mobile-tabs'), !authPages.has(page), page);
  assert.equal(html.split('css/mobile-navigation.css').length, 2, page);
  assert.equal(html.split('js/mobile-navigation.js').length, 2, page);
  assert.ok(html.includes('viewport-fit=cover'), page);
  assert.equal(html.split('css/mobile-home.css').length, page === 'index.html' ? 2 : 1, page);
  assert.equal(html.split('js/mobile-home.js').length, page === 'index.html' ? 2 : 1, page);
  assert.equal(html.split('css/mobile-results.css').length, page === 'vysledky.html' ? 2 : 1, page);
  assert.equal(html.split('js/mobile-results.js').length, page === 'vysledky.html' ? 2 : 1, page);
  assert.equal(html.split('css/mobile-detail.css').length, page === 'detail.html' ? 2 : 1, page);
  assert.equal(html.split('css/mobile-reservations.css').length, page === 'moje-rezervace.html' ? 2 : 1, page);
  assert.equal(html.split('css/mobile-add-offer.css').length, page === 'nabidnout.html' ? 2 : 1, page);
  assert.equal(html.split('css/mobile-account.css').length, page === 'ucet-mobile.html' ? 2 : 1, page);
  if (page !== 'ucet-mobile.html') {
    assert.match(html, /<nav\b[^>]*id="mainNav" hidden>/, page);
    assert.ok(!readFileSync(join(root, page), 'utf8').includes('css/mobile-home.css'), page);
    assert.ok(!readFileSync(join(root, page), 'utf8').includes('data-rentulo-mobile-page'), page);
  } else assert.ok(!existsSync(join(root, page)));
}
const { composeMobileResults } = await import('./compose-results.mjs');
assert.equal(removeMobileShell(readFileSync(join(output, 'vysledky.html'), 'utf8')), composeMobileResults(readFileSync(join(root, 'vysledky.html'), 'utf8'), readFileSync(join(mobile, 'ui', 'results.html'), 'utf8')));
for (const [source, bundled] of [['navigation.css', 'css/mobile-navigation.css'], ['navigation.js', 'js/mobile-navigation.js'], ['home.css', 'css/mobile-home.css'], ['home.js', 'js/mobile-home.js'], ['results.css', 'css/mobile-results.css'], ['results.js', 'js/mobile-results.js'], ['detail.css', 'css/mobile-detail.css'], ['reservations.css', 'css/mobile-reservations.css'], ['add-offer.css', 'css/mobile-add-offer.css']]) {
  assert.deepEqual(readFileSync(join(mobile, 'ui', source)), readFileSync(join(output, bundled)), source);
}
assert.ok(existsSync(join(output, 'js', 'results-page.js')));
for (const language of ['sk', 'en', 'de', 'pl']) {
  assert.ok(existsSync(join(output, 'js', `i18n-${language}.js`)), language);
}
const categories = ['household', 'garden', 'construction', 'hobby', 'party', 'other'];
for (const asset of ['rentulo-logo-mark.png', ...categories.map(name => `categories/${name}.webp`)]) {
  assert.deepEqual(readFileSync(join(output, 'assets', asset)), readFileSync(join(root, 'assets', asset)), asset);
}
const client = readFileSync(join(output, 'js', 'supabase-config.js'), 'utf8');
assert.match(client, /^const RENTULO_DEPLOY_TARGET = "test";$/m);
assert.match(client, /^const SUPABASE_URL = "https:\/\/vspposovhdgvbeukoivh\.supabase\.co\/";$/m);
assert.match(client, /^const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_[A-Za-z0-9_-]+";$/m);
for (const name of ['.git', '.env', 'supabase', 'api', 'docs', 'tests', 'node_modules', 'README.md', 'HANDOVER.md']) {
  assert.equal(existsSync(join(output, name)), false, `${name} must not be bundled`);
}
console.log(`PASS: ${builtPages.length} pages, 5 languages, 6 original category icons, logo, TEST-only config, isolated assets, mobile navigation shell`);

// A separate mobile layout with the shared source controls and graphics.
const home = readFileSync(join(output, 'index.html'), 'utf8');
const originalHome = readFileSync(join(root, 'index.html'), 'utf8');
const { composeMobileHome } = await import('./compose-home.mjs');
assert.ok(originalHome.includes('<section class="home-hero">'));
assert.ok(!home.includes('<section class="home-hero">'));
assert.ok(home.includes('<section class="mobile-home"'));
assert.ok(!home.includes('class="home-offer-cta"'));
assert.ok(!home.includes('data-i18n="home.titleFirst"'));
assert.ok(!originalHome.includes('class="mobile-home"'));
const controls = ['homeSearchForm','home-search-what','home-search-where','homeNearbySearchButton','homeNearbySearchStatus','home-search-when','home-date-from','home-date-to','home-date-clear','home-date-error','homeMapPreviews','homeOffersMap','homeMapStatus','homeMapEmptyStatus','homeMapZoomIn','homeMapZoomOut','emailChangeNotice','mainNav','mobileHomeFeedStatus','mobileHomeMap'];
for (const id of controls) assert.equal(home.split(`id="${id}"`).length, 2, id);
const categoryMarkup = html => html.match(/<button type="button" class="home-point-button" data-category=[\s\S]*?<\/button>/g);
assert.equal(categoryMarkup(home).length, 6);
assert.deepEqual(categoryMarkup(home), categoryMarkup(originalHome));
assert.match(home, /<details id="mobileHomeMap" class="mobile-home-map mobile-browse-only">/);
assert.match(home, /<h1 id="mobileHomeTitle" data-mobile-home-text="title">Co si dnes půjčíte\?<\/h1>/);
assert.match(home, /<button type="submit" class="mobile-home-submit">\s*<span data-i18n="home.searchButton">Vyhledat<\/span>/);
assert.equal(home.match(/type="submit" class="mobile-home-submit"/g)?.length, 1);
assert.ok(!home.includes('class="mobile-home-filter"'));
assert.ok(home.indexOf('id="home-search-what"') < home.indexOf('id="home-search-where"'));
assert.ok(home.indexOf('id="home-search-where"') < home.indexOf('id="home-search-when"'));
assert.ok(home.indexOf('id="home-search-when"') < home.indexOf('class="mobile-home-submit"'));
assert.match(home, /<label for="home-search-what"/);
assert.match(home, /<label for="home-search-where"/);
assert.match(home, /href="index.html\?view=search"/);
assert.match(home, /href="index.html\?view=search#home-search-where"/);
assert.match(home, /<form id="homeSearchForm" class="mobile-home-search mobile-search-only" hidden>/);
assert.ok(!home.includes('id="homePinModal"'));
const ownerPage = readFileSync(join(output, 'moje-nabidky.html'), 'utf8');
assert.match(ownerPage, /id="mobileOwnerPinButton"[^>]*data-home-pin-open="true" hidden/);
const modal = html => html.match(/<div class="home-pin-overlay"[\s\S]*?<\/section>\s*<\/div>/)?.[0];
assert.equal(modal(ownerPage), modal(originalHome), 'PIN dialog moved without changing its controls');
assert.equal(builtPages.filter(page => readFileSync(join(output, page), 'utf8').includes('id="homePinModal"')).length, 1);
const navSource = readFileSync(join(output, 'js', 'navigation.js'), 'utf8');
assert.match(navSource, /if \(activePage !== "mobile-account"\) \{\s*nav.hidden = true;\s*return;/);
assert.ok(navSource.includes('nav.innerHTML = navRenderAppAccount(currentUser)'));
assert.ok(navSource.includes('pin.hidden = !currentUser'));
assert.ok(navSource.includes('void navLogoutUser()'));
assert.ok(navSource.includes('navSavePreferredLanguage(language)'));
const pickupSource = readFileSync(join(output, 'js', 'pickup-security.js'), 'utf8');
const originalPickup = readFileSync(join(root, 'js', 'pickup-security.js'), 'utf8');
const reload = `          const target = "moje-nabidky.html#handoff-" + encodeURIComponent(data.reservation_id);
          if (document.documentElement.dataset.rentuloMobilePage === "moje-nabidky.html") {
            window.history.replaceState(window.history.state, "", target);
            window.location.reload();
          } else window.location.assign(target);`;
assert.ok(pickupSource.includes(reload));
assert.equal(pickupSource.replace(reload, '          window.location.assign("moje-nabidky.html#handoff-" + encodeURIComponent(data.reservation_id));'), originalPickup, 'PIN security implementation must be identical except same-page reload');
for (const name of ['login-page.js','password-recovery-page.js']) assert.match(readFileSync(join(output,'js',name),'utf8'), /case "ucet-mobile.html":\s*return "ucet-mobile.html";/);
assert.ok(home.indexOf('id="homeMapPreviews"') < home.indexOf('id="mobileHomeMap"'));
assert.ok(home.includes('data-i18n="home.availabilityCz"'));
const homeCss = readFileSync(join(mobile, 'ui', 'home.css'), 'utf8');
assert.match(homeCss, /grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/);
assert.match(homeCss, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
assert.match(homeCss, /@media \(max-width: 359px\)/);
const template = readFileSync(join(mobile, 'ui', 'home.html'), 'utf8');
const footer = readFileSync(join(mobile, 'ui', 'home-footer.html'), 'utf8');
assert.throws(() => composeMobileHome(originalHome.replace('class="home-points"', 'class="changed"'), template, footer));
assert.equal(home.split('id="mobileHomeFooter"').length, 2);
assert.ok(home.indexOf('id="homePlatformReviews"') < home.indexOf('id="mobileHomeFooter"'));
assert.ok(home.includes(footer.trim()));
assert.ok(!originalHome.includes('id="mobileHomeFooter"'));
assert.match(footer, /class="mobile-home-footer mobile-browse-only"/);
assert.doesNotMatch(footer, /<h[1-6]\b|mobileHomeFooterTitle/);
assert.match(footer, /<nav class="mobile-home-footer-links" aria-label="Rentulo">/);
assert.match(homeCss, /\.mobile-home-footer-links a \{[^}]*min-height: 44px;[^}]*font-size: 13px;/);
assert.match(homeCss, /\.mobile-home-footer-credit \{[^}]*font-size: 11px;/);
const footerLinks = [...footer.matchAll(/<a href="([^"]+)"><span data-i18n="([^"]+)">/g)];
assert.deepEqual(footerLinks.map(link => link[1]), ['jak-to-funguje.html','kontakt.html','kontakt.html#nahlaseni-obsahu','obchodni-podminky.html','ochrana-osobnich-udaju.html']);
for (const [, href, key] of footerLinks) {
  const [page, anchor] = href.split('#');
  const target = readFileSync(join(output, page), 'utf8');
  if (anchor) assert.ok(target.includes(`id="${anchor}"`), href);
  for (const language of ['cs','sk','en','de','pl']) {
    const dictionary = readFileSync(join(output, 'js', language === 'cs' ? 'i18n.js' : `i18n-${language}.js`), 'utf8');
    assert.ok(dictionary.includes(JSON.stringify(key) + ':'), `${language}: ${key}`);
  }
}
assert.match(homeCss, /html\[data-mobile-home-view="search"\] \.mobile-home-footer \{ display: none !important; \}/);
assert.match(homeCss, /\.mobile-browse-search \{ border: 2px solid #176747;/);
assert.match(homeCss, /\.mobile-browse-location \{ min-height: 52px;/);
assert.match(homeCss, /\.mobile-home \.home-map-preview-title \{ font-size: 17px;/);
assert.match(homeCss, /\.mobile-home \.home-map-preview-price \{ font-size: 16px;/);
assert.match(homeCss, /\.mobile-home \.home-map-preview-city \{ order: 2; font-size: 14px;/);
console.log('PASS: app-only scrolling footer after reviews, five local links and translations, highlighted search/location, readable listing cards');
console.log('PASS: separate mobile home template, all existing control IDs, exact original category markup, browse/search separation, account hub, PIN moved intact, map disclosure, five-language labels');
await import('./check-home.mjs');
await import('./check-navigation.mjs');
await import('./check-account.mjs');

await import('./check-results.mjs');

await import('./check-detail.mjs');

await import('./check-reservations.mjs');

await import('./check-add-offer.mjs');

await import('./check-my-offers.mjs');

await import('./check-account-design.mjs');

await import('./check-settings-design.mjs');

await import('./check-auth-design.mjs');
await import('./check-history-design.mjs');

await import('./check-information-design.mjs');
