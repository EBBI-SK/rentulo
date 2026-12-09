import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const mobile = fileURLToPath(new URL('.', import.meta.url));
const html = readFileSync(join(mobile, 'www', 'moje-rezervace.html'), 'utf8');
const css = readFileSync(join(mobile, 'ui', 'reservations.css'), 'utf8');
assert.equal(html.split('css/mobile-reservations.css').length, 2);
for (const id of ['reservationsList', 'reservationsNotice', 'reservationCancelModal', 'reservationPaymentModal', 'reservationPaymentModalNoShowWarning']) {
  assert.equal(html.split(`id="${id}"`).length, 2, id);
}
for (const script of ['auth-guard', 'reservation-status', 'reservations', 'reservation-extension-ui', 'reservations-page', 'pickup-security']) {
  assert.equal(html.split(`src="js/${script}.js"`).length, 2, script);
}
assert.match(html, /data-rentulo-back="true"/);
assert.match(css, /\.detail-row:not\(\.open\) \{ display: none !important; \}/);
assert.match(css, /\.reservation-confirm-modal\[hidden\] \{ display: none !important; \}/);
assert.match(css, /\.pickup-pin-card \{ grid-column: 1 \/ -1;/);
assert.match(css, /min-height: 48px !important/);
assert.deepEqual(readFileSync(join(mobile, 'www', 'css', 'mobile-reservations.css')), readFileSync(join(mobile, 'ui', 'reservations.css')));
console.log('PASS: mobile-only reservation styling, existing reservation and payment controls, PIN placement, collapsed details and modal visibility');
