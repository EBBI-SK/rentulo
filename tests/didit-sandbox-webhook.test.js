"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const load = import("../supabase/functions/didit-webhook/handler.mjs");
const BASE = "https://vspposovhdgvbeukoivh.supabase.co";
const USER = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const SESSION = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const WORKFLOW = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const EVENT = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const SECRET = "test-webhook-secret";
const RECONCILE = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const NOW = 1796133600;
const KEY = "test-service-role";
const ENV = { SUPABASE_URL: `${BASE}/`, DIDIT_API_KEY: "sk_test_mock", DIDIT_WORKFLOW_ID: WORKFLOW,
  DIDIT_WEBHOOK_SECRET: SECRET, SUPABASE_SERVICE_ROLE_KEY: KEY };
function report(extra = {}) { return { status: "Approved", ...extra }; }
function sample() {
  return { event_id: EVENT, timestamp: NOW, created_at: NOW - 2, webhook_type: "status.updated",
    environment: "sandbox", session_id: SESSION, workflow_id: WORKFLOW, vendor_data: `rentulo-test:${USER}`,
    status: "Approved", session_kind: "user", decision: { session_id: SESSION, workflow_id: WORKFLOW,
      vendor_data: `rentulo-test:${USER}`, status: "Approved", session_kind: "user",
      id_verifications: [report({ full_name: "Petr Novák", date_of_birth: "1990-01-02", age: 36, document_number: "private-document", portrait_image: "private-url" })],
      liveness_checks: [report({ score: 98.4, selfie: "private-selfie" })], face_matches: [report({ score: 95 })],
      ip_analyses: [report({ ip_address: "203.0.113.1" })] } };
}
function sign(bytes) { return createHmac("sha256", SECRET).update(bytes).digest("hex"); }
async function setup({ env = {}, outcome = "applied", responseStatus = 200, networkError = false, responses = [] } = {}) {
  const { createDiditWebhookHandler, canonicalJson } = await load;
  const calls = [];
  const effective = { ...ENV, ...env };
  const handle = createDiditWebhookHandler({ getEnv: name => effective[name], now: () => NOW * 1000,
    request: async (target, init) => {
      calls.push({ target, init });
      if (networkError) throw new Error("must not leak provider data");
      if (responses.length) {
        const next = responses.shift();
        if (next instanceof Error) throw next;
        return new Response(JSON.stringify(next.body), { status: next.status ?? 200 });
      }
      return new Response(JSON.stringify(outcome), { status: responseStatus });
    } });
  const send = async (event = sample(), extra = {}) => {
    const body = extra.body ?? JSON.stringify(event);
    const headers = { "content-type": "application/json", "x-timestamp": String(event.timestamp),
      "x-signature-v2": sign(canonicalJson(event)), ...extra.headers };
    return handle(new Request("https://example.test/functions/v1/didit-webhook", { method: "POST", body, headers }));
  };
  return { calls, send, handle, canonicalJson };
}
function payload(s) { return JSON.parse(s.calls[0].init.body); }

test("webhook entrypoint wires the same tested handler", () => {
  const file = fs.readFileSync(path.join(__dirname, "..", "supabase", "functions", "didit-webhook", "index.ts"), "utf8");
  assert.match(file, /Deno\.serve\(createDiditWebhookHandler\(/);
});
test("canonical JSON preserves Unicode, sorted keys, arrays, empty objects and integer values", async () => {
  const { canonicalJson } = await load;
  assert.equal(canonicalJson({ z: [1.0, {}, { b: "Novák", a: 2 }], 10: 10, 2: 2 }), '{"10":10,"2":2,"z":[1,{},{"a":2,"b":"Novák"}]}');
});
test("valid V2 signature with independently constructed canonical fixture", async () => {
  const s = await setup();
  // Fixed fixture: do not generate its signature with the implementation being tested.
  const event = { timestamp: NOW, environment: "sandbox", webhook_type: "user.status.updated", name: "Novák" };
  const canonical = `{"environment":"sandbox","name":"Novák","timestamp":${NOW},"webhook_type":"user.status.updated"}`;
  const r = await s.send(event, { headers: { "x-signature-v2": sign(canonical) } });
  assert.equal(r.status, 200); assert.equal(s.calls.length, 0);
});
test("valid approval sends only minimal evidence to one atomic server-only RPC", async () => {
  const s = await setup(); const r = await s.send();
  assert.equal(r.status, 200); assert.deepEqual(await r.json(), { ok: true, result: "applied" });
  assert.equal(s.calls.length, 1);
  assert.equal(s.calls[0].target, `${BASE}/rest/v1/rpc/apply_didit_test_result`);
  assert.equal(s.calls[0].init.headers.Authorization, `Bearer ${KEY}`);
  assert.equal(s.calls[0].init.redirect, "error");
  assert.deepEqual(payload(s), { p_user_id: USER, p_session_id: SESSION, p_workflow_id: WORKFLOW, p_event_id: EVENT,
    p_event_created_at: NOW - 2, p_provider_status: "Approved", p_reason: "eligible", p_verified_name: "Petr Novák" });
  assert.doesNotMatch(s.calls[0].init.body, /private-document|private-url|private-selfie|1990-01-02|203\.0\.113\.1/);
});
test("exact raw-body signature fallback supports provider float representation", async () => {
  const s = await setup(); const event = sample();
  const raw = JSON.stringify(event).replace('"score":95', '"score":95.0');
  const r = await s.send(event, { body: raw, headers: { "x-signature-v2": "bad", "x-signature": sign(raw) } });
  assert.equal(r.status, 200); assert.equal(s.calls.length, 1);
});
test("invalid signature, simple-only signature and tampered decision never reach the database", async () => {
  const s = await setup(); const event = sample();
  const tampered = sample(); tampered.decision.id_verifications[0].full_name = "Another Name";
  for (const extra of [{ headers: { "x-signature-v2": "0".repeat(64) } },
    { headers: { "x-signature-v2": "", "x-signature-simple": sign(`${NOW}:${SESSION}:Approved:status.updated`) } },
    { body: JSON.stringify(tampered) }]) {
    assert.equal((await s.send(event, extra)).status, 401);
  }
  assert.equal(s.calls.length, 0);
});
test("stale, future, malformed or unsigned dispatch timestamps are rejected", async () => {
  const s = await setup();
  for (const ts of [String(NOW - 301), String(NOW + 301), `${NOW}x`, "", String(NOW - 1)]) {
    assert.equal((await s.send(sample(), { headers: { "x-timestamp": ts } })).status, 401);
  }
  assert.equal(s.calls.length, 0);
});
test("wrong project, live key, missing secret and live event are blocked", async () => {
  for (const [env, expected] of [[{ SUPABASE_URL: "https://prod.supabase.co" }, 403], [{ DIDIT_API_KEY: "sk_live_mock" }, 503],
    [{ DIDIT_WEBHOOK_SECRET: "" }, 503], [{ SUPABASE_SERVICE_ROLE_KEY: "" }, 503]]) {
    const s = await setup({ env }); assert.equal((await s.send()).status, expected); assert.equal(s.calls.length, 0);
  }
  const s = await setup(); const e = sample(); e.environment = "live";
  assert.equal((await s.send(e)).status, 403); assert.equal(s.calls.length, 0);
});
test("signed console diagnostic, business, unrelated workflow and unlinked vendor events are acknowledged without writes", async () => {
  const s = await setup();
  let r = await s.send(sample(), { headers: { "x-didit-test-webhook": "true" } });
  assert.deepEqual(await r.json(), { ok: true, result: "test_event_ignored" });
  for (const patch of [{ session_kind: "business" }, { workflow_id: SESSION }, { vendor_data: "sample-user" }, { webhook_type: "transaction.created" }]) {
    r = await s.send({ ...sample(), ...patch }); assert.equal(r.status, 200);
  }
  assert.equal(s.calls.length, 0);
});
test("invalid event ID, unknown status, invalid source time and oversized request rejected", async () => {
  const s = await setup();
  for (const patch of [{ event_id: "missing" }, { status: "Verified" }, { created_at: "yesterday" }, { created_at: NOW + 301 }]) {
    assert.equal((await s.send({ ...sample(), ...patch })).status, 400);
  }
  assert.equal((await s.send(sample(), { body: "x".repeat(2 * 1024 * 1024 + 1) })).status, 413);
  assert.equal(s.calls.length, 0);
});
test("declined, in review and unfinished sessions never submit positive evidence", async () => {
  for (const status of ["Declined", "In Review", "In Progress", "Expired", "Resubmitted", "Kyc Expired"]) {
    const s = await setup(); const e = sample(); e.status = status; delete e.decision;
    assert.equal((await s.send(e)).status, 200);
    assert.equal(payload(s).p_provider_status, status); assert.equal(payload(s).p_reason, "not_approved"); assert.equal(payload(s).p_verified_name, null);
  }
});
test("all required checks must pass even after manual approval", async () => {
  for (const field of ["id_verifications", "liveness_checks", "face_matches", "ip_analyses"]) {
    for (const replacement of [null, [], [{ status: "In Review" }], [{ status: "Declined" }]]) {
      const s = await setup(); const e = sample(); e.decision[field] = replacement; e.trigger = "manual_review";
      assert.equal((await s.send(e)).status, 200); assert.equal(payload(s).p_reason, "checks_incomplete"); assert.equal(payload(s).p_verified_name, null);
    }
  }
});
test("approval without an internally consistent decision is not trusted", async () => {
  for (const patch of [{ session_id: USER }, { workflow_id: USER }, { vendor_data: "different" }, { status: "Declined" }, { session_kind: "business" }]) {
    const s = await setup(); const e = sample(); Object.assign(e.decision, patch);
    await s.send(e); assert.equal(payload(s).p_reason, "missing_decision");
  }
  const s = await setup(); const e = sample(); delete e.decision; await s.send(e); assert.equal(payload(s).p_reason, "missing_decision");
});
test("age 18+, real calendar date and name are required; missing optional DOB may use verified age", async () => {
  for (const patch of [{ age: 17 }, { age: 30, date_of_birth: "2015-01-01" }, { age: 36, date_of_birth: "1990-02-31" },
    { age: null, date_of_birth: null }, { age: "36", date_of_birth: null }]) {
    const s = await setup(); const e = sample(); Object.assign(e.decision.id_verifications[0], patch);
    await s.send(e); assert.equal(payload(s).p_reason, "adult_not_confirmed");
  }
  for (const patch of [{ age: 18, date_of_birth: null }, { age: null, date_of_birth: "1990-01-02" }]) {
    const s = await setup(); const e = sample(); Object.assign(e.decision.id_verifications[0], patch);
    await s.send(e); assert.equal(payload(s).p_reason, "eligible");
  }
  const s = await setup(); const e = sample(); e.decision.id_verifications[0].full_name = null;
  await s.send(e); assert.equal(payload(s).p_reason, "name_missing");
  const t = await setup(); Object.assign(e.decision.id_verifications[0], { first_name: "Petr", last_name: "Novák" });
  await t.send(e); assert.equal(payload(t).p_verified_name, "Petr Novák");
});
test("data correction event uses same validated evidence path", async () => {
  const s = await setup(); await s.send({ ...sample(), webhook_type: "data.updated" });
  assert.equal(payload(s).p_reason, "eligible");
});
test("duplicate, unlinked and unavailable account outcomes are acknowledged", async () => {
  for (const outcome of ["duplicate", "unlinked", "account_unavailable"]) {
    const s = await setup({ outcome }); const r = await s.send();
    assert.deepEqual(await r.json(), { ok: true, result: outcome });
  }
});
test("database failure is retriable and never leaks details", async () => {
  for (const setupOptions of [{ responseStatus: 500, outcome: { details: "secret" } }, { networkError: true }, { outcome: "unexpected" }]) {
    const s = await setup(setupOptions); const r = await s.send();
    assert.equal(r.status, 503); assert.doesNotMatch(JSON.stringify(await r.json()), /secret|provider data/);
  }
});
test("SQL deployment is guarded, atomic, RLS-enabled, and preserves protected profile fields", () => {
  const sql = fs.readFileSync(path.join(__dirname, "..", "docs", "sql", "didit_sandbox_webhook_TEST.sql"), "utf8");
  assert.match(sql, /begin;[\s\S]*Didit Sandbox: TEST project only[\s\S]*commit;/i);
  assert.match(sql, /existing profile protection differs from reviewed TEST baseline/);
  assert.match(sql, /didit_verification_sessions enable row level security/i);
  assert.match(sql, /revoke all on table public\.didit_verification_sessions from public, anon, authenticated, service_role/i);
  assert.match(sql, /before insert or update on public\.profiles/i);
  assert.match(sql, /New profiles must be unverified/);
  assert.match(sql, /Identity verification can only be changed by the trusted backend/);
  assert.match(sql, /Stripe Connect profile fields can only be changed by the trusted backend/);
  assert.match(sql, /Account lifecycle fields can only be changed by the trusted backend/);
  assert.match(sql, /p_event_created_at < v_current\.last_event_created_at/);
  assert.match(sql, /v_current\.last_event_id = p_event_id/);
  assert.match(sql, /v_current\.session_id <> p_session_id or v_current\.workflow_id <> p_workflow_id/);
  assert.match(sql, /v_reason := 'name_mismatch'/);
  assert.match(sql, /update public\.profiles set is_verified = v_verified/);
  assert.match(sql, /delete from public\.didit_verification_sessions where user_id = old\.id/);
  assert.match(sql, /grant execute on function public\.apply_didit_test_result\(uuid,uuid,uuid,uuid,bigint,text,text,text\) to service_role/);
});

function conflictResponse() { return { body: `reconcile:${RECONCILE}` }; }
function currentDecision(patch = {}) { return { ...sample().decision, environment: "sandbox", ...patch }; }

test("conflict is resolved by current Didit decision, not signed event order", async () => {
  const s = await setup({ responses: [conflictResponse(), { body: currentDecision({ status: "Declined" }) }, { body: "reconciled" }] });
  const r = await s.send(sample());
  assert.deepEqual(await r.json(), { ok: true, result: "reconciled" });
  assert.equal(s.calls.length, 3);
  assert.equal(s.calls[1].target, `https://verification.didit.me/v3/session/${SESSION}/decision/`);
  assert.equal(s.calls[1].init.method, "GET");
  assert.equal(s.calls[1].init.headers["x-api-key"], ENV.DIDIT_API_KEY);
  assert.equal(s.calls[1].init.headers.Authorization, undefined);
  assert.equal(s.calls[1].init.redirect, "error");
  assert.deepEqual(JSON.parse(s.calls[2].init.body), { ...payload(s), p_provider_status: "Declined", p_reason: "not_approved", p_verified_name: null, p_reconcile_token: RECONCILE });
});
test("authoritative approval still requires every check, adult and verified name", async () => {
  for (const [decision, reason] of [
    [currentDecision({ status: "APPROVED" }), "eligible"],
    [currentDecision({ face_matches: [] }), "checks_incomplete"],
    [currentDecision({ liveness_checks: null }), "checks_incomplete"],
    [currentDecision({ id_verifications: [report({ age: 17, full_name: "Petr Novák" })] }), "adult_not_confirmed"],
    [currentDecision({ id_verifications: [report({ age: 36, full_name: null })] }), "name_missing"],
  ]) {
    const s = await setup({ responses: [conflictResponse(), { body: decision }, { body: "reconciled" }] });
    const e = sample(); e.status = "Declined"; delete e.decision;
    assert.equal((await s.send(e)).status, 200);
    const p = JSON.parse(s.calls[2].init.body);
    assert.equal(p.p_reason, reason);
    assert.equal(p.p_verified_name, reason === "eligible" ? "Petr Novák" : null);
    assert.doesNotMatch(s.calls[2].init.body, /private-document|private-url|private-selfie|1990-01-02/);
  }
});
test("current decision must belong to the same user, session, workflow and sandbox", async () => {
  for (const patch of [{ session_id: USER }, { vendor_data: "another" }, { workflow_id: USER }, { session_kind: "business" }, { environment: "live" }, { status: "Unknown" }]) {
    const s = await setup({ responses: [conflictResponse(), { body: currentDecision(patch) }] });
    assert.equal((await s.send()).status, 503);
    assert.equal(s.calls.length, 2);
  }
});
test("API errors leave the conflict unresolved and retryable; no approval fallback", async () => {
  for (const response of [{ body: { detail: "private error" }, status: 403 }, { body: { detail: "private error" }, status: 429 }, new Error("private error"), { body: null }]) {
    const s = await setup({ responses: [conflictResponse(), response] });
    const r = await s.send();
    assert.equal(r.status, 503);
    assert.equal(s.calls.length, 2);
    assert.doesNotMatch(JSON.stringify(await r.json()), /private error/);
  }
});
test("superseded reconciliation is retried and old schema conflicts are not acknowledged", async () => {
  const s = await setup({ responses: [conflictResponse(), { body: currentDecision() }, { body: "superseded" }] });
  const r = await s.send();
  assert.equal(r.status, 503);
  assert.deepEqual(await r.json(), { error: "RECONCILIATION_SUPERSEDED" });
  for (const outcome of ["conflict", "stale", "reconcile:not-a-uuid"]) {
    const t = await setup({ outcome });
    assert.equal((await t.send()).status, 503);
    assert.equal(t.calls.length, 1);
  }
});
test("reconciliation SQL guards TEST, uses a single service-only result RPC and compare-and-swap", () => {
  const sql = fs.readFileSync(path.join(__dirname, "..", "docs", "sql", "didit_sandbox_webhook_reconcile_TEST.sql"), "utf8");
  assert.match(sql, /begin;[\s\S]*Didit Sandbox: TEST project only[\s\S]*commit;/i);
  assert.match(sql, /installed result function differs from reviewed baseline/);
  assert.match(sql, /drop function public\.apply_didit_test_result\(uuid,uuid,uuid,uuid,bigint,text,text,text\)/);
  assert.match(sql, /p_reconcile_token uuid default null/);
  assert.match(sql, /security invoker set search_path = ''/i);
  assert.match(sql, /v_current\.reconcile_token is distinct from p_reconcile_token/);
  assert.match(sql, /v_current\.last_event_id is distinct from p_event_id/);
  assert.match(sql, /return 'superseded'/);
  assert.match(sql, /result_reason = 'event_conflict', verified_at = null, reconcile_token = v_token/);
  assert.match(sql, /set is_verified = false/);
  assert.match(sql, /reconcile_token = null/);
  assert.match(sql, /v_reason := 'name_mismatch'/);
  assert.match(sql, /v_current\.last_event_id = p_event_id and v_current\.result_reason <> 'event_conflict'/);
  assert.doesNotMatch(sql, /p_event_created_at < v_current\.last_event_created_at/);
  assert.match(sql, /grant execute on function public\.apply_didit_test_result\(uuid,uuid,uuid,uuid,bigint,text,text,text,uuid\) to service_role/);
});
