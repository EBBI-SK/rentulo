import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const mobile = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('..', import.meta.url));
const html = readFileSync(join(mobile, 'www', 'nabidnout.html'), 'utf8');
const original = readFileSync(join(root, 'nabidnout.html'), 'utf8');
const css = readFileSync(join(mobile, 'ui', 'add-offer.css'), 'utf8');
assert.equal(html.split('css/mobile-add-offer.css').length, 2);
assert.ok(!original.includes('css/mobile-add-offer.css'));
const form = value => value.match(/<form\b[^>]*id="offerForm"[\s\S]*?<\/form>/)?.[0];
assert.ok(form(original));
assert.equal(form(html), form(original), 'The complete original form must remain identical');
for (const id of ['offerForm', 'toolPhoto', 'toolPhotoPreview', 'removeToolPhotoButton', 'toolName', 'toolCategory', 'toolPrice', 'toolMinRentalDays', 'toolDescription', 'pickupUseCustom', 'pickupCustomFields', 'pickupStreet', 'pickupCity', 'pickupPostalCode', 'pickupNote', 'offerTransportConfirmation', 'saveDraftButton', 'publishOfferButton', 'offerFormMessage']) {
  assert.equal(html.split(`id="${id}"`).length, 2, id);
}
for (const script of ['auth-guard', 'offer-policy', 'identity-required', 'offer-form-page']) assert.equal(html.split(`src="js/${script}.js"`).length, 2, script);
assert.deepEqual(readFileSync(join(mobile, 'www', 'js', 'offer-form-page.js')), readFileSync(join(root, 'js', 'offer-form-page.js')));
assert.match(css, /\.offer-card-body \[hidden\] \{ display: none !important; \}/);
assert.match(css, /font-size: 16px/);
assert.deepEqual(readFileSync(join(mobile, 'www', 'css', 'mobile-add-offer.css')), readFileSync(join(mobile, 'ui', 'add-offer.css')));
console.log('PASS: isolated mobile add-offer styling, original form, validation, publication requirements, and draft/publish logic unchanged');
