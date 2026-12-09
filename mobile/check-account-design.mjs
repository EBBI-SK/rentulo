import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const mobile = fileURLToPath(new URL('.', import.meta.url));
const output = join(mobile, 'www');
const read = (base, name) => readFileSync(join(base, name), 'utf8');
const css = read(mobile, 'ui/account.css');
assert.equal(read(output, 'css/mobile-account.css'), css);
for (const page of readdirSync(output).filter(name => name.endsWith('.html'))) {
  assert.equal(read(output, page).split('css/mobile-account.css').length, page === 'ucet-mobile.html' ? 2 : 1, page);
}
const account = read(output, 'ucet-mobile.html');
const unshelled = account.replace(/ data-rentulo-mobile-page="[^"]+"(?: data-rentulo-mobile-tabs)?/, '')
  .replace(', viewport-fit=cover', '')
  .replace('  <link rel="stylesheet" href="css/mobile-navigation.css" />\n', '')
  .replace('  <link rel="stylesheet" href="css/mobile-account.css" />\n', '')
  .replace('  <script src="js/mobile-navigation.js"></script>\n', '');
assert.equal(unshelled, read(mobile, 'ui/account.html'), 'Built account matches its mobile template and script list');
assert.match(account, /<main class="mobile-account-page">\s*<a href="index\.html" class="rentulo-mobile-back" data-rentulo-back="true" data-i18n="history\.back">[^<]+<\/a>\s*<h1 id="mobileAccountTitle">/);
assert.equal([...account.matchAll(/data-rentulo-back="true"/g)].length, 1, 'One contextual back link');
assert.doesNotMatch(account, /class="(?:header mobile-account-header|logo|logo-icon|logo-text)"/);
assert.match(css, /\.mobile-account-page > a\.rentulo-mobile-back \{[^}]*min-height: 44px;/);
assert.match(css, /\.nav-language-menu\[hidden\] \{ display: none !important; \}/);
assert.ok(css.includes('href="prihlaseni.html"'));
assert.ok(css.includes('href="nastaveni.html#accountCancellationSection"'));
const helpScope = 'html[data-rentulo-mobile-page="ucet-mobile.html"] #mainNav .mobile-account-group:has(> .mobile-account-card > a[href="jak-to-funguje.html"])';
const helpRules = css.slice(css.indexOf('/* Secondary help links, matching the compact home footer.'));
assert.ok(helpRules.startsWith('/* Secondary help links'), 'Compact help section exists');
for (const suffix of ['', ' > h2', ' > .mobile-account-card', ' .mobile-account-row', ' .mobile-account-chevron']) {
  assert.ok(helpRules.includes(helpScope + suffix + ' {'), 'Help-only selector ' + suffix);
}
assert.match(helpRules, /min-height: 44px;/);
assert.match(helpRules, /font-size: 13px !important;/);
assert.match(helpRules, /background: transparent;/);
assert.equal([...helpRules.matchAll(/^[^\s/][^\n]*\{$/gm)].length, 5, 'Only the five help-specific CSS rules');
console.log('PASS: isolated mobile account design, contextual account back link, exact template and script list, preserved language disclosure');
