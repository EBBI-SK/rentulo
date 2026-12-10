import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const read = name => readFileSync(fileURLToPath(new URL(name, import.meta.url)), 'utf8');
const html = read('www/vysledky.html'), original = read('../vysledky.html');
const js = read('www/js/results-page.js'), originalJs = read('../js/results-page.js');
const ui = read('ui/results.js'), css = read('ui/results.css');
for (const id of ['resultsTitle','resultsList','results-search-what','results-search-where','results-search-when','results-date-from','results-date-to','results-date-clear','results-date-error','results-when-value','results-when-heading','results-date-status','categoryFilter','priceFilter','results-search-button','nearbyResultsBanner','nearbyResultsText']) {
  assert.equal(html.split(`id="${id}"`).length, 2, id);
}
for (const re of [/<select id="categoryFilter">[\s\S]*?<\/select>/,/<select id="priceFilter">[\s\S]*?<\/select>/,/<details class="search-date-picker" id="results-search-when">[\s\S]*?<\/details>/]) assert.equal(html.match(re)?.[0], original.match(re)?.[0]);
assert.match(html, /class="mobile-results-toolbar"/);

// The three disclosures must fill equal grid tracks, including wrapped labels.
const toolbar = css.match(/\.mobile-results-toolbar \{([^}]+)\}/)[1];
const disclosure = css.match(/\.mobile-results-toolbar > details \{([^}]+)\}/)[1];
const summary = css.match(/\.mobile-results-toolbar > details > summary \{([^}]+)\}/)[1];
assert.match(toolbar, /grid-template-columns: repeat\(3,minmax\(0,1fr\)\)/);
assert.match(toolbar, /align-items: stretch;/);
assert.match(disclosure, /width: 100%; margin: 0; padding: 0;/);
assert.match(summary, /display: grid;/);
assert.match(summary, /align-content: start; justify-items: center;/);
assert.match(summary, /box-sizing: border-box; width: 100%; height: 100%; min-width: 0; min-height: 66px;/);
assert.match(css, /\.mobile-results-toolbar > details > summary span \{[^}]*overflow: visible; text-overflow: clip;/);
assert.equal(read('www/css/mobile-results.css'), css, 'built results style must match source');
// Native date inputs must not exceed their tracks or touch each other on iOS.
assert.match(css, /\.mobile-results-toolbar \.search-date-popover \{[^}]*box-sizing: border-box; gap: 12px; grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
assert.match(css, /\.mobile-results-toolbar \.search-date-control input\[type="date"\] \{[^}]*box-sizing: border-box; width: 100%; min-width: 0; max-width: 100%;[^}]*-webkit-appearance: none; appearance: none;/);
assert.match(css, /@media \(max-width: 359px\) \{\s*\.mobile-results-toolbar \.search-date-popover \{ grid-template-columns: minmax\(0, 1fr\);/);
// iOS date value is a separate internal box; keep its single line centered.
const dateRule = css.match(/\.mobile-results-toolbar \.search-date-control input\[type="date"\] \{([^}]*)\}/)?.[1];
assert.ok(dateRule, 'missing mobile date control style');
assert.match(dateRule, /display: flex; align-items: center;/);
assert.match(dateRule, /height: 44px; min-height: 44px;/);
assert.match(css, /\.mobile-results-toolbar \.search-date-control input\[type="date"\]::-webkit-date-and-time-value \{[^}]*height: 42px;[^}]*line-height: 42px; text-align: center;/);



assert.ok(!html.includes('<div class="results-searchbar" role="search">'));
assert.equal(html.split('data-rentulo-back="true"').length,2);
assert.match(js, /<a class="result-card mobile-result-card" href="\$\{escapeHtml\(getResultOfferDetailLink\(offerId\)\)\}">/);
assert.match(js, /data-owner-rating-id="\$\{escapeHtml\(getOfferOwnerId\(offer\)\)\}"/);
assert.match(js, /window\.rentuloMobileResults\.setResults\(sortedOffers\)/);
assert.match(js, /window\.rentuloMobileResults\.setResults\(null\)/);
assert.match(css, /grid-template-columns: repeat\(2, minmax\(0,1fr\)\)/);
// The Leaflet overlay is an SVG too: only control icons may be resized.
assert.doesNotMatch(css, /\.mobile-results\s+svg\s*\{/);
assert.match(css, /\.mobile-results-search > svg,\s*\.mobile-results-clear > svg,\s*\.mobile-results-toolbar > details > summary svg,\s*#mobileResultsMapToggle > svg\s*\{[^}]*width: 22px; height: 22px;/);
assert.match(read('www/css/mobile-results.css'), /Scope icon sizing to controls/);
assert.match(ui, /L\.circleMarker\(/);
assert.match(css, /@media \(min-width: 600px\)[\s\S]*?grid-template-columns: repeat\(3,minmax\(0,1fr\)\)/);
assert.match(ui, /client\.rpc\('get_public_map_offers'\)/);
assert.match(ui, /!byId\.has\(id\)/);
assert.match(ui, /link\.textContent = getOfferName/);
assert.match(ui, /token !== generation/);
assert.ok(!ui.includes('localStorage') && !ui.includes('geolocation'));
for (const lang of ['cs','sk','en','de','pl']) assert.match(ui, new RegExp('^    '+lang+': \\{ location:', 'm'));
for (const name of ['offerMatchesSearch','getAvailableOfferIdsForDates','updateUrlFromCurrentControls','updateDisplayedOwnerRatings','setupResultsEvents']) {
  const re = new RegExp('    (?:async )?function '+name+'\\([^\\n]*?\\) \\{[\\s\\S]*?\\n    \\}');
  assert.equal(js.match(re)?.[0], originalJs.match(re)?.[0], name);
}
console.log('PASS: dedicated results layout, original filter/date controls and logic, escaped clickable cards, 2/3-column grid, filtered approximate map and five languages');
