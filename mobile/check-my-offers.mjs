import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const mobile = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('..', import.meta.url));
const read = (base, path) => readFileSync(join(base, path), 'utf8');
const output = join(mobile, 'www');
for (const [page, sheet] of [['moje-nabidky.html','my-offers'],['edit-nabidka.html','edit-offer']]) {
  const html = read(output, page);
  assert.equal(html.split(`css/mobile-${sheet}.css`).length, 2);
  assert.ok(!read(root, page).includes(`css/mobile-${sheet}.css`));
  assert.equal(read(output, `css/mobile-${sheet}.css`), read(mobile, `ui/${sheet}.css`));
}
const owner = read(output, 'moje-nabidky.html');
for (const id of ['offersList','accountMessage','ownerDebtsSection','offerDeleteModal','homePinModal','homePinForm','mobileOwnerPinButton']) assert.equal(owner.split(`id="${id}"`).length, 2, id);
for (const script of ['auth-guard','identity-required','offers-page','my-offers-flow','pickup-security']) assert.equal(owner.split(`src="js/${script}.js"`).length, 2, script);
const edit = read(output, 'edit-nabidka.html');
const form = html => html.match(/<form\b[^>]*class="edit-card-body"[\s\S]*?<\/form>/)?.[0];
assert.ok(form(edit));
assert.equal(form(edit), form(read(root, 'edit-nabidka.html')), 'Original edit form must remain identical');
for (const script of ['offers-page','my-offers-flow','edit-offer']) assert.equal(read(output, `js/${script}.js`), read(root, `js/${script}.js`), script);
assert.match(read(mobile, 'ui/my-offers.css'), /\.request-detail:not\(\.open\) \{ display: none !important; \}/);
assert.match(read(mobile, 'ui/my-offers.css'), /#mobileOwnerPinButton\[hidden\] \{ display: none !important; \}/);
assert.match(read(mobile, 'ui/edit-offer.css'), /\.edit-card-body \[hidden\] \{ display: none !important; \}/);
console.log('PASS: isolated mobile owner management styles; original offer/booking/PIN controls and edit form/JS unchanged');
