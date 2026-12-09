import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const mobile = fileURLToPath(new URL('.', import.meta.url));
const root = join(mobile, '..');
const output = join(mobile, 'www');
const read = (base, name) => readFileSync(join(base, name), 'utf8');
const pages = new Set(['historie.html', 'zkusenosti.html']);
assert.equal(read(output, 'css/mobile-history.css'), read(mobile, 'ui/history.css'));
for (const page of readdirSync(output).filter(name => name.endsWith('.html'))) {
  const html = read(output, page);
  assert.equal(html.split('css/mobile-history.css').length, pages.has(page) ? 2 : 1, page);
  if (!pages.has(page)) continue;
  const original = read(root, page);
  const main = text => text.match(/<main\b[\s\S]*?<\/main>/i)?.[0];
  assert.ok(main(original), page);
  assert.equal(main(html), main(original), `${page}: original controls, links and translations`);
  assert.ok(html.includes(' data-rentulo-mobile-tabs'), page);
  assert.ok(!original.includes('css/mobile-history.css'), page);
  const scripts = text => [...text.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)].map(x => x[1]);
  const expected = scripts(original);
  if (!expected.includes('js/seo.js')) expected.push('js/seo.js');
  expected.push('js/mobile-navigation.js');
  assert.deepEqual(scripts(html), expected, `${page}: script list`);
}
for (const script of ['history-page.js','history-i18n.js','platform-reviews.js']) {
  assert.equal(read(output, `js/${script}`), read(root, `js/${script}`), script);
}
assert.match(read(mobile,'ui/history.css'), /\.history-detail:not\(\.open\) \{ display: none !important; \}/);
assert.match(read(output,'historie.html'), /id="offerHistorySection"\s+hidden/);
assert.match(read(output,'zkusenosti.html'), /id="platformReviewsForm"[^>]*\bhidden/);
assert.match(read(output,'zkusenosti.html'), /id="platformReviewsSubmit"\s+disabled/);
console.log('PASS: isolated mobile history and platform review CSS; original controls, review scripts and hidden/disabled defaults unchanged');
