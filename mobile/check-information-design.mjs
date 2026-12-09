import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const mobile = fileURLToPath(new URL('.', import.meta.url));
const root = join(mobile, '..');
const output = join(mobile, 'www');
const read = (base, name) => readFileSync(join(base, name), 'utf8');
const pages = new Set(['jak-to-funguje.html', 'kontakt.html', 'obchodni-podminky.html', 'ochrana-osobnich-udaju.html']);
const built = readdirSync(output).filter(name => name.endsWith('.html'));
assert.equal(read(output, 'css/mobile-information.css'), read(mobile, 'ui/information.css'));
const main = text => text.match(/<main\b[\s\S]*?<\/main>/i)?.[0];
const scripts = text => [...text.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(x => x[1]);
for (const page of pages) assert.ok(built.includes(page), `Missing information page: ${page}`);
for (const page of built) {
  const html = read(output, page);
  assert.equal(html.split('css/mobile-information.css').length, pages.has(page) ? 2 : 1, page);
  if (!pages.has(page)) continue;
  const original = read(root, page);
  assert.ok(main(original), page);
  assert.equal(main(html), main(original), `${page}: all original content, legal text, anchors and links`);
  assert.ok(html.includes(' data-rentulo-mobile-tabs'), page);
  assert.ok(!original.includes('css/mobile-information.css'), page);
  const expected = scripts(original);
  // The existing site builder appends SEO on pages without it.
  if (!expected.includes('js/seo.js')) expected.push('js/seo.js');
  expected.push('js/mobile-navigation.js');
  assert.deepEqual(scripts(html), expected, `${page}: original script order plus mobile navigation`);
}
assert.match(read(output,'kontakt.html'), /id="nahlaseni-obsahu"/);
assert.match(read(output,'obchodni-podminky.html'), /id="nevyzvednuti"/);
console.log('PASS: information and legal CSS only on four mobile pages; all original legal text, links, anchors and scripts retained');
