import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { adaptIdentityRequired, adaptIdentitySettings } from './compose-identity.mjs';
const mobile = fileURLToPath(new URL('.', import.meta.url));
const root = fileURLToPath(new URL('..', import.meta.url));
const output = join(mobile, 'www');
const read = (base, name) => readFileSync(join(base, name), 'utf8');
const html = read(output, 'nastaveni.html');
const original = read(root, 'nastaveni.html');
const css = read(mobile, 'ui/settings.css');
assert.equal(read(output, 'css/mobile-settings.css'), css);
for (const page of readdirSync(output).filter(name => name.endsWith('.html'))) {
  assert.equal(read(output, page).split('css/mobile-settings.css').length, page === 'nastaveni.html' ? 2 : 1, page);
}
assert.ok(!original.includes('css/mobile-settings.css'));
assert.ok(!original.includes('js/mobile-settings.js'));
assert.equal(read(output, 'js/mobile-settings.js'), read(mobile, 'ui/settings.js'));
for (const page of readdirSync(output).filter(name => name.endsWith('.html'))) {
  assert.equal(read(output, page).split('js/mobile-settings.js').length, page === 'nastaveni.html' ? 2 : 1, page);
}
const main = text => text.match(/<main class="settings-page">[\s\S]*?<\/main>/)?.[0];
assert.ok(main(original));
assert.equal(main(html), main(original), 'All existing settings controls and forms remain identical');
for (const id of ['profileForm','notificationSettingsSection','passwordForm','accountCancellationSection','languageSettingsSection','identitySettingsSection','connectSettingsSection','settingsContent','settingsLoadState','accountCancellationConfirmation']) {
  assert.equal(html.split(`id="${id}"`).length, 2, id);
}
for (const script of ['auth-guard','password-visibility','settings-page','settings-language','connect-settings','identity-required','identity-settings']) {
  assert.equal(html.split(`src="js/${script}.js"`).length, 2, script);
}
for (const script of ['auth-guard','password-visibility','settings-language','connect-settings']) assert.equal(read(output, `js/${script}.js`), read(root, `js/${script}.js`), script);
assert.equal(read(output, 'js/identity-settings.js'), adaptIdentitySettings(read(root, 'js/identity-settings.js')), 'Only reviewed Android identity adaptation allowed');
// The earlier app-only settings-anchor and identity-return adaptations are preserved.
const anchorAdaptation = `      const wasHidden = content.hidden;
      content.hidden = isLoading || isError;
      const anchors = ["#profileForm", "#notificationSettingsSection", "#passwordForm", "#accountCancellationSection", "#languageSettingsSection"];
      if (wasHidden && !content.hidden && anchors.includes(window.location.hash)) {
        const target = document.getElementById(window.location.hash.slice(1));
        window.requestAnimationFrame(() => { if (target && target.getClientRects().length) target.closest(".settings-card")?.scrollIntoView({block: "start"}); });
      }`;
const settingsScript = read(output, 'js/settings-page.js');
assert.ok(settingsScript.includes(anchorAdaptation));
assert.equal(settingsScript.replace(anchorAdaptation, '      content.hidden = isLoading || isError;'), read(root, 'js/settings-page.js'));
const mobileReturn = 'return "detail.html?" + new URLSearchParams({ id, od: context.from, do: context.to, cas: context.time }).toString();';
const webReturn = 'return "/nabidka/" + id + "?" + new URLSearchParams({ od: context.from, do: context.to, cas: context.time }).toString();';
const identityScript = read(output, 'js/identity-required.js');
assert.ok(identityScript.includes(mobileReturn));
assert.equal(identityScript, adaptIdentityRequired(read(root, 'js/identity-required.js').replace(webReturn, mobileReturn)), 'Only the native guard and local booking return may differ');
assert.ok(css.includes('.settings-content:not([hidden]):has('));
assert.ok(css.includes('.settings-card:not([hidden])'));
assert.ok(css.includes('.settings-card [hidden] { display: none !important;') || css.includes('.settings-card [hidden],'));
for (const view of ['identity', 'payouts']) assert.ok(css.includes(`[data-rentulo-verification-view="${view}"]`));
const helper = read(mobile, 'ui/settings.js');
assert.ok(helper.includes('MutationObserver(syncView)'));
assert.ok(helper.includes('hashchange'));
assert.ok(helper.includes('verificationSessionId'));
assert.ok(!/\.hidden\s*=|\.disabled\s*=|\.checked\s*=|\bfetch\s*\(|\.invoke\s*\(|history\.replaceState\s*\(/.test(helper.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '')));
console.log('PASS: isolated mobile settings style, original controls, reviewed native identity adaptation, anchored sections and retained cancellation recovery states');
await import('./check-didit-native.mjs');
