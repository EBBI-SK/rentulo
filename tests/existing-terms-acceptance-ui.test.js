'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createController, TEXT, DEFER_KEY } = require('../js/terms-acceptance.js');

function fixture({ accepted = false, values, page = 'uvod', lang = 'cs' } = {}) {
  const storageValues = values || new Map();
  const calls = [];
  const state = { open: false, renders: [], resets: 0 };
  const view = {
    render(model) { state.model = model; state.renders.push(model); },
    open() { state.open = true; },
    close() { state.open = false; },
    resetConfirmation() { ++state.resets; }
  };
  let user = { id: 'existing-user' };
  let selectedLanguage = lang;
  let currentAccepted = accepted;
  let responder = async name => {
    if (name === 'rentulo_accept_terms') currentAccepted = true;
    return { data: currentAccepted, error: null };
  };
  const client = { rpc(name, args) { calls.push({ name, args }); return responder(name, args); } };
  const storage = {
    getItem: key => storageValues.get(key) || null,
    setItem: (key, value) => storageValues.set(key, value),
    removeItem: key => storageValues.delete(key)
  };
  const controller = createController(view, storage);
  return {
    controller, calls, state, storageValues,
    refresh: (selectedPage = page) => controller.refresh({ client, user, page: selectedPage,
      getLanguage: () => selectedLanguage, getCurrentUser: () => user }),
    setUser: value => { user = value; },
    setLanguage: value => { selectedLanguage = value; controller.languageChanged(); },
    respond: value => { responder = value; }
  };
}

test('existing user must explicitly accept the exact versions in their current language', async () => {
  const f = fixture({ lang: 'sk' });
  await f.refresh();
  assert.equal(f.state.model.status, 'required');
  assert.equal(f.state.open, true);
  assert.deepEqual(f.calls, [{ name: 'rentulo_terms_status', args: undefined }]);
  assert.equal(await f.controller.accept(false), false);
  assert.equal(f.calls.length, 1);
  assert.equal(await f.controller.accept(true), true);
  assert.deepEqual(f.calls[1], { name: 'rentulo_accept_terms', args: {
    p_terms_version: '1.1', p_privacy_version: '1.0', p_language: 'sk', p_confirmed: true
  }});
  assert.equal(f.state.open, false);
  assert.equal(f.state.model.status, 'accepted');
  assert.equal(f.storageValues.size, 0);
  await f.refresh();
  assert.equal(f.state.open, false);
  assert.equal(f.state.model.status, 'accepted');
});

test('a user already accepted at signup does not get another dialog', async () => {
  const f = fixture({ accepted: true });
  await f.refresh();
  assert.equal(f.state.model.status, 'accepted');
  assert.equal(f.state.open, false);
  assert.equal(await f.controller.accept(true), false);
  assert.equal(f.calls.length, 1);
});

test('Later keeps access to other pages and never records acceptance; the notice remains', async () => {
  const f = fixture();
  await f.refresh();
  f.controller.later();
  assert.equal(f.state.open, false);
  assert.equal(f.state.model.status, 'required');
  assert.equal(f.storageValues.get(DEFER_KEY), '1.1:existing-user');
  assert.equal(f.calls.length, 1);
  const next = fixture({ values: f.storageValues, page: 'historie' });
  await next.refresh();
  assert.equal(next.state.open, false);
  assert.equal(next.state.model.status, 'required');
  next.controller.open();
  assert.equal(next.state.open, true);
  next.controller.forgetDismissal('existing-user');
  assert.equal(next.storageValues.size, 0);
});

test('anonymous visitors, auth pages and the linked legal pages do not get the notice', async () => {
  const f = fixture();
  for (const page of ['prihlaseni', 'registrace', 'ucet-vytvoren', 'obchodni-podminky', 'ochrana-osobnich-udaju']) {
    await f.refresh(page);
    assert.equal(f.state.model.status, 'hidden');
    assert.equal(f.state.open, false);
  }
  f.setUser(null);
  await f.refresh();
  assert.equal(f.calls.length, 0);
});

test('status RPC failure is not treated as either acceptance or refusal; retry works', async () => {
  const f = fixture();
  f.respond(async () => ({ data: null, error: { message: 'Unavailable' } }));
  await f.refresh();
  assert.equal(f.state.model.status, 'error');
  assert.equal(f.state.open, false);
  assert.equal(await f.controller.accept(true), false);
  f.respond(async () => ({ data: false, error: null }));
  await f.controller.retry();
  assert.equal(f.state.model.status, 'required');
  assert.equal(f.state.open, true);
});

test('a rejected acceptance stays unaccepted and can be retried', async () => {
  const f = fixture();
  await f.refresh();
  f.respond(async () => ({ data: false, error: null }));
  assert.equal(await f.controller.accept(true), false);
  assert.equal(f.state.model.status, 'required');
  assert.equal(f.state.model.submitError, true);
  assert.equal(f.state.open, true);
  f.respond(async () => ({ data: true, error: null }));
  assert.equal(await f.controller.accept(true), true);
  assert.equal(f.state.model.status, 'accepted');
  assert.equal(f.state.model.submitError, false);
});

test('double click cannot submit twice and an old response cannot accept a different account', async () => {
  const f = fixture();
  await f.refresh();
  let resolve;
  f.respond(() => new Promise(r => { resolve = r; }));
  const pending = f.controller.accept(true);
  assert.equal(f.state.model.busy, true);
  assert.equal(await f.controller.accept(true), false);
  assert.equal(f.calls.length, 2);
  f.setUser({ id: 'different-account' });
  f.controller.reset();
  resolve({ data: true, error: null });
  assert.equal(await pending, false);
  assert.equal(f.state.model.status, 'hidden');
  assert.equal(f.state.open, false);
});

test('old status response is ignored after logout', async () => {
  const f = fixture();
  let resolve;
  f.respond(() => new Promise(r => { resolve = r; }));
  const pending = f.refresh();
  f.setUser(null);
  await f.refresh();
  resolve({ data: false, error: null });
  await pending;
  assert.equal(f.state.model.status, 'hidden');
  assert.equal(f.state.open, false);
});

test('five complete languages and a language change require renewed explicit confirmation', async () => {
  const keys = Object.keys(TEXT.cs).sort();
  assert.deepEqual(Object.keys(TEXT).sort(), ['cs','de','en','pl','sk']);
  for (const dictionary of Object.values(TEXT)) {
    assert.deepEqual(Object.keys(dictionary).sort(), keys);
    assert.ok(Object.values(dictionary).every(value => typeof value === 'string' && value.trim()));
    assert.match(dictionary.consent, /1\.1/);
    assert.match(dictionary.consent, /1\.0/);
  }
  const f = fixture();
  await f.refresh();
  f.setLanguage('de');
  assert.equal(f.state.resets, 1);
  assert.equal(f.state.model.language, 'de');
  await f.controller.accept(true);
  assert.equal(f.calls[1].args.p_language, 'de');
});

test('shared navigation loads the UI in TEST and PROD and never awaits RPC inside auth callback', () => {
  const nav = fs.readFileSync(path.join(__dirname, '../js/navigation.js'), 'utf8');
  const ui = fs.readFileSync(path.join(__dirname, '../js/terms-acceptance.js'), 'utf8');
  assert.match(nav, /!\["test", "prod"\]\.includes\(RENTULO_DEPLOY_TARGET\)\) return;/);
  assert.match(nav, /script\.src = "js\/terms-acceptance\.js";/);
  const init = nav.slice(nav.indexOf('async function initializeSharedNavigation()'), nav.indexOf('document.addEventListener("rentuloLanguageChanged"'));
  assert.match(init, /if \(document\.body\.dataset\.authRequired === "true"\) \{\s*if \(!window\.rentuloAuthGuard \|\| !await window\.rentuloAuthGuard\.requireUser\(\)\) return;\s*\} else \{\s*await navGetVerifiedUser\(\);\s*\}/);
  assert.match(init, /renderSharedNavigation\(page\);\s*document\.body\.removeAttribute\("data-auth-pending"\);\s*void navRefreshTermsAcceptance\(page\);/);
  assert.match(nav, /window\.setTimeout\(\(\) => \{ void navRefreshTermsAcceptance\(page\); \}, 0\);/);
  assert.match(ui, /href="obchodni-podminky\.html" target="_blank" rel="noopener noreferrer"/);
  assert.match(ui, /href="ochrana-osobnich-udaju\.html" target="_blank" rel="noopener noreferrer"/);
  assert.match(ui, /class="rentulo-terms-accept" disabled/);
  assert.doesNotMatch(ui, /localStorage|user_metadata/);
});
