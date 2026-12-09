import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const mobile = fileURLToPath(new URL('.', import.meta.url));
const root = join(mobile, '..');
const output = join(mobile, 'www');
const read = (base, name) => readFileSync(join(base, name), 'utf8');
const pages = new Set(['prihlaseni.html', 'registrace.html', 'obnova-hesla.html', 'ucet-vytvoren.html']);
assert.equal(read(output, 'css/mobile-auth.css'), read(mobile, 'ui/auth.css'));
for (const page of readdirSync(output).filter(name => name.endsWith('.html'))) {
  const html = read(output, page);
  assert.equal(html.split('css/mobile-auth.css').length, pages.has(page) ? 2 : 1, page);
  if (!pages.has(page)) continue;
  const original = read(root, page);
  const main = text => text.match(/<main\b[\s\S]*?<\/main>/i)?.[0];
  assert.ok(main(original), page);
  assert.equal(main(html), main(original), `${page}: original form, links and translations`);
  assert.ok(!html.includes(' data-rentulo-mobile-tabs'), page);
  assert.ok(!original.includes('css/mobile-auth.css'), page);
  const scripts = text => [...text.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(x => x[1]);
  const expectedScripts = scripts(original);
  // The existing web build adds SEO to pages that do not already load it.
  // The mobile build then appends its navigation script. Keep the exact order
  // and count of every script; do not silently filter out unexpected scripts.
  if (!expectedScripts.includes('js/seo.js')) expectedScripts.push('js/seo.js');
  expectedScripts.push('js/mobile-navigation.js');
  assert.deepEqual(scripts(html), expectedScripts, `${page}: script list`);
}
for (const script of ['registration-page.js','password-visibility.js']) assert.equal(read(output, `js/${script}`), read(root, `js/${script}`), script);
const mobileReturn = 'case "ucet-mobile.html":\n          return "ucet-mobile.html";\n        case "nastaveni.html":';
for (const script of ['login-page.js','password-recovery-page.js']) {
  const adapted = read(output, `js/${script}`);
  assert.ok(adapted.includes(mobileReturn), script);
  assert.equal(adapted.replace(mobileReturn, 'case "nastaveni.html":'), read(root, `js/${script}`), script);
}
assert.match(read(output,'obnova-hesla.html'), /class="auth-form hidden" id="setPasswordForm"/);
for (const id of ['termsBusiness','termsPrivacy','privateIndividualConfirmation']) {
  const input = read(output, 'registrace.html').match(new RegExp(`<input\\b[^>]*id="${id}"[^>]*>`))?.[0];
  assert.ok(input, id); assert.ok(!/\bchecked\b/i.test(input), id);
}
console.log('PASS: mobile auth CSS only, unchanged forms, scripts and consent defaults, no bottom tabs');
