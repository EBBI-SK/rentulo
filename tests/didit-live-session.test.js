"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const load = import("../supabase/functions/create-didit-session/handler.mjs");
const BASE = "https://tfvgxrdjrpicgtvovehl.supabase.co";
const USER_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const WORKFLOW_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const SESSION_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const URL = "https://verify.didit.me/session/mock-token";
const VERSION = "rentulo-biometric-v1-2026-12-02";
const ATTEMPT = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const GIVEN = "2026-12-01T10:00:00.000Z";
const PRIVACY = { consentActive: false, cleanupPending: false, currentConsent: false, manualPending: false };
const CHOICE = { action: "start", consentAccepted: true, consentVersion: VERSION, language: "cs" };
const AUTH = { id: USER_ID, role: "authenticated", email_confirmed_at: "2026-12-01T10:00:00Z" };
const PROFILE = { id: USER_ID, account_status: "active", is_verified: false };
const SESSION = { session_id: SESSION_ID, workflow_id: WORKFLOW_ID,
  vendor_data: `rentulo-live:${USER_ID}`, session_kind: "user", url: URL,
  status: "Not Started", session_token: "mock-token", extra_private_data: "do not return" };

function response(data, status = 200) { return new Response(JSON.stringify(data), { status }); }
async function setup(options = {}) {
  const { createDiditSessionHandler } = await load;
  const calls = [];
  const env = { SUPABASE_URL: `${BASE}/`, SUPABASE_ANON_KEY: "test-anon", SUPABASE_SERVICE_ROLE_KEY: "test-service-role", DIDIT_API_KEY: "sk_live_mock", DIDIT_WORKFLOW_ID: WORKFLOW_ID, DIDIT_LIVE_ENABLED: "true", ...options.env };
  const handle = createDiditSessionHandler({
    getEnv: (key) => env[key],
    request: async (target, init) => {
      const url = String(target);
      calls.push({ url, init });
      if (url === `${BASE}/auth/v1/user`) return response(options.auth ?? AUTH, options.authStatus ?? 200);
      if (url.startsWith(`${BASE}/rest/v1/profiles?`)) return response(options.profiles ?? [PROFILE], options.profileStatus ?? 200);
      if (url.startsWith(`${BASE}/rest/v1/didit_verification_sessions?`)) return response(options.evidence ?? [], options.evidenceStatus ?? 200);
      if (url === `${BASE}/rest/v1/rpc/didit_live_privacy_status`) return response(options.privacy ?? PRIVACY, options.privacyStatus ?? 200);
      if (url === `${BASE}/rest/v1/rpc/request_didit_live_privacy_action`) return response(options.privacyAction ?? (JSON.parse(init.body).p_action === "manual" ? "manual_requested" : "withdrawn"), options.privacyActionStatus ?? 200);
      if (url === `${BASE}/rest/v1/rpc/begin_didit_live_consent`) {
        const args = JSON.parse(init.body);
        const existing = options.evidence?.[0] && ["Not Started", "In Progress", "Awaiting User", "Resubmitted"].includes(options.evidence[0].provider_status);
        const allowed = args.p_accepted === true || existing;
        return response(options.consent ?? (allowed ? { id: ATTEMPT, given_at: GIVEN, language: args.p_language ?? "cs", version: VERSION, origin: args.p_origin, session_id: existing ? options.evidence[0].session_id : null } : {error: "CONSENT_REQUIRED"}), options.consentStatus ?? 200);
      }
      if (url === "https://verification.didit.me/v3/session/") {
        if (options.networkError) throw new Error("mock secret must not escape");
        return response(options.session ?? SESSION, options.upstreamStatus ?? 201);
      }
      if (url === `${BASE}/rest/v1/rpc/register_didit_live_session`) return response(options.registration ?? "registered", options.registrationStatus ?? 200);
      throw new Error("Unexpected endpoint");
    },
  });
  return { calls, handle, send: (extra = {}) => handle(new Request("https://example.test/functions/v1/create-didit-session", {
    method: "POST", headers: { origin: "https://rentulo.com", authorization: "Bearer user-jwt" }, body: JSON.stringify(CHOICE), ...extra,
  })) };
}

test("Edge entrypoint wires the same tested handler", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "supabase", "functions", "create-didit-session", "index.ts"), "utf8");
  assert.match(source, /Deno\.serve\(createDiditSessionHandler\(/);
});
test("non-PROD deployment is refused before any network call", async () => {
  const s = await setup({ env: { SUPABASE_URL: "https://production.supabase.co" } });
  assert.equal((await s.send()).status, 403); assert.equal(s.calls.length, 0);
});
for (const env of [{ DIDIT_API_KEY: "sk_test_mock" }, { DIDIT_API_KEY: "" }, { DIDIT_WORKFLOW_ID: "invalid" }]) {
  test(`invalid LIVE configuration is refused: ${Object.keys(env)[0]} ${Object.values(env)[0] === "" ? "missing" : "invalid"}`, async () => {
    const s = await setup({ env }); assert.equal((await s.send()).status, 503); assert.equal(s.calls.length, 0);
  });
}
test("TEST browser origin and unsupported method are rejected", async () => {
  const s = await setup();
  assert.equal((await s.send({ headers: { origin: "https://rentulo.eu", authorization: "Bearer user-jwt" } })).status, 403);
  assert.equal((await s.send({ method: "GET", body: undefined })).status, 405); assert.equal(s.calls.length, 0);
});
test("PROD browser preflight supports authenticated function invocation", async () => {
  const s = await setup();
  const r = await s.send({ method: "OPTIONS", body: undefined, headers: { origin: "https://rentulo.com" } });
  assert.equal(r.status, 204); assert.equal(r.headers.get("access-control-allow-origin"), "https://rentulo.com");
  assert.equal(s.calls.length, 0);
});
test("missing or invalid user JWT cannot reach Didit", async () => {
  const s = await setup({ authStatus: 401 });
  assert.equal((await s.send({ headers: {} })).status, 401); assert.equal(s.calls.length, 0);
  assert.equal((await s.send()).status, 401); assert.equal(s.calls.length, 1);
});
for (const auth of [{ ...AUTH, email_confirmed_at: null }, { ...AUTH, is_anonymous: true }, { ...AUTH, role: "service_role" }]) {
  test(`noneligible auth actor cannot reach Didit: ${JSON.stringify(auth)}`, async () => {
    const s = await setup({ auth }); assert.equal((await s.send()).status, 401); assert.equal(s.calls.length, 1);
  });
}
test("inactive, missing, unrelated and already verified profiles are refused", async () => {
  for (const [profiles, status] of [[[{ ...PROFILE, account_status: "deactivated" }], 403], [[], 403], [[{ ...PROFILE, id: SESSION_ID }], 403], [[{ ...PROFILE, is_verified: true }], 409]]) {
    const s = await setup({ profiles }); assert.equal((await s.send()).status, status); assert.equal(s.calls.length, 2);
  }
});
test("session creation binds provider session to authenticated account before returning the URL", async () => {
  const s = await setup();
  const r = await s.send({ body: JSON.stringify({ ...CHOICE, user_id: SESSION_ID, workflow_id: SESSION_ID, callback: "https://evil.test", given_at: "forged", sandbox_scenario: "anything" }) });
  assert.equal(r.status, 200); assert.equal(r.headers.get("cache-control"), "no-store");
  assert.deepEqual(await r.json(), { session_id: SESSION_ID, url: URL, status: "Not Started" });
  assert.equal(s.calls.length, 6);
  assert.equal(s.calls[0].init.headers.Authorization, "Bearer user-jwt");
  assert.equal(s.calls[1].init.headers.Authorization, "Bearer user-jwt");
  const profileUrl = new globalThis.URL(s.calls[1].url);
  assert.equal(profileUrl.searchParams.get("id"), `eq.${USER_ID}`);
  assert.equal(profileUrl.searchParams.get("select"), "id,account_status,is_verified,stripe_connect_status");
  const evidenceUrl = new globalThis.URL(s.calls[2].url);
  assert.equal(evidenceUrl.searchParams.get("user_id"), `eq.${USER_ID}`);
  assert.equal(evidenceUrl.searchParams.get("select"), "session_id,provider_status,result_reason,verified_at");
  assert.equal(s.calls[2].init.headers.Authorization, "Bearer test-service-role");
  assert.ok(s.calls[3].url.endsWith("/begin_didit_live_consent"));
  assert.deepEqual(JSON.parse(s.calls[3].init.body), { p_user_id: USER_ID, p_workflow_id: WORKFLOW_ID, p_version: VERSION, p_language: "cs", p_origin: "https://rentulo.com", p_accepted: true });
  assert.equal(s.calls[4].init.headers["x-api-key"], "sk_live_mock");
  assert.equal(s.calls[4].init.headers["Idempotency-Key"], ATTEMPT);
  assert.equal(s.calls[4].init.headers.Authorization, undefined);
  assert.equal(s.calls[4].init.redirect, "error");
  assert.deepEqual(JSON.parse(s.calls[4].init.body), { workflow_id: WORKFLOW_ID, vendor_data: `rentulo-live:${USER_ID}`, callback: "https://rentulo.com/nastaveni.html?didit=return", language: "cs", biometric_consent: { given_at: GIVEN, text_version: VERSION+"-cs" } });
  assert.equal(s.calls[5].init.headers.Authorization, "Bearer test-service-role");
  assert.deepEqual(JSON.parse(s.calls[5].init.body), { p_user_id: USER_ID, p_session_id: SESSION_ID, p_workflow_id: WORKFLOW_ID, p_consent_id: ATTEMPT });
  assert.deepEqual(s.calls.map(({init}) => init.method || "GET"), ["GET", "GET", "GET", "POST", "POST", "POST"]);
});
test("language-prefixed hosted verification URL is accepted", async () => {
  const s = await setup({ session: { ...SESSION, url: "https://verify.didit.me/sk/session/mock-token" } });
  assert.equal((await s.send()).status, 200);
});
test("untrusted verification URLs and mismatched response identifiers are refused", async () => {
  for (const session of [
    { ...SESSION, url: "https://verify.didit.me.evil.test/session/mock-token" },
    { ...SESSION, url: "https://user@verify.didit.me/session/mock-token" },
    { ...SESSION, url: "http://verify.didit.me/session/mock-token" },
    { ...SESSION, url: "https://verify.didit.me/other/path" },
    { ...SESSION, vendor_data: "another-user" },
    { ...SESSION, workflow_id: SESSION_ID },
    { ...SESSION, session_kind: "business" },
    { ...SESSION, session_id: "missing" },
  ]) {
    const s = await setup({ session }); const r = await s.send();
    assert.equal(r.status, 502); assert.deepEqual(await r.json(), { error: "DIDIT_RESPONSE_INVALID" });
  }
});
test("provider errors and network errors do not leak upstream details", async () => {
  const a = await setup({ upstreamStatus: 400, session: { secret: "not public" } });
  assert.deepEqual(await (await a.send()).json(), { error: "DIDIT_SESSION_CREATE_FAILED" });
  const b = await setup({ networkError: true });
  assert.deepEqual(await (await b.send()).json(), { error: "SESSION_SERVICE_UNAVAILABLE" });
});


test("registration failure never exposes the hosted verification URL", async () => {
  const s = await setup({ registrationStatus: 500 });
  assert.deepEqual(await (await s.send()).json(), { error: "SESSION_REGISTRATION_FAILED" });
});
test("reused unfinished session can be returned without resetting its evidence", async () => {
  const s = await setup({ registration: "existing", evidence: [{ session_id: SESSION_ID, provider_status: "In Progress", result_reason: "not_approved", verified_at: null }] });
  assert.equal((await s.send()).status, 200);
});
test("review-pending or unavailable account does not return a verification URL", async () => {
  for (const [registration, code] of [["review_pending", "VERIFICATION_IN_REVIEW"], ["account_unavailable", "ACCOUNT_UNAVAILABLE"]]) {
    const s = await setup({ registration }); const r = await s.send();
    assert.equal(r.status, 409); assert.deepEqual(await r.json(), { error: code });
  }
});
test("completed provider session cannot be reused as a fresh registration", async () => {
  const s = await setup({ session: { ...SESSION, status: "Approved" } });
  assert.equal((await s.send()).status, 502); assert.equal(s.calls.length, 5);
});

const EVIDENCE = { session_id: SESSION_ID, provider_status: "Not Started", result_reason: "not_approved", verified_at: null };
const statusBody = { body: JSON.stringify({ action: "status", user_id: SESSION_ID, status: "Approved", is_verified: true }) };
for (const [label, profile, evidence, expected] of [
  ["new account", PROFILE, [], "not_started"],
  ["Stripe ready does not prove identity", { ...PROFILE, stripe_connect_status: "ready" }, [], "not_started"],
  ["unfinished", PROFILE, [EVIDENCE], "unfinished"],
  ["resubmission", PROFILE, [{ ...EVIDENCE, provider_status: "Resubmitted" }], "unfinished"],
  ["manual review", PROFILE, [{ ...EVIDENCE, provider_status: "In Review" }], "review"],
  ["reconciliation pending", PROFILE, [{ ...EVIDENCE, provider_status: "Declined", result_reason: "event_conflict" }], "review"],
  ["declined", PROFILE, [{ ...EVIDENCE, provider_status: "Declined" }], "failed"],
  ["expired", PROFILE, [{ ...EVIDENCE, provider_status: "Expired" }], "failed"],
  ["approved without checks", PROFILE, [{ ...EVIDENCE, provider_status: "Approved", result_reason: "checks_incomplete" }], "failed"],
  ["approved with name mismatch", PROFILE, [{ ...EVIDENCE, provider_status: "Approved", result_reason: "name_mismatch" }], "failed"],
  ["inconsistent profile", { ...PROFILE, is_verified: true }, [], "review"],
  ["eligible but profile not updated", PROFILE, [{ ...EVIDENCE, provider_status: "Approved", result_reason: "eligible", verified_at: "2026-12-01T10:00:00Z" }], "review"],
  ["fully verified", { ...PROFILE, is_verified: true }, [{ ...EVIDENCE, provider_status: "Approved", result_reason: "eligible", verified_at: "2026-12-01T10:00:00Z" }], "verified"],
]) {
  test(`status read: ${label}`, async () => {
    const s = await setup({ profiles: [profile], evidence });
    const r = await s.send(statusBody);
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("cache-control"), "no-store");
    const result = await r.json();
    assert.deepEqual(result, { status: expected, payoutsReady: profile.stripe_connect_status === "ready", ...PRIVACY, ...(evidence[0]?.result_reason === "name_mismatch" ? { reason: "name_mismatch" } : {}) });
    assert.equal(s.calls.length, 4);
    const url = new globalThis.URL(s.calls[2].url);
    assert.equal(url.searchParams.get("user_id"), `eq.${USER_ID}`);
    assert.equal(s.calls[2].init.headers.Authorization, "Bearer test-service-role");
    assert.ok(s.calls.every(call => !call.url.includes("verification.didit.me")));
  });
}
test("review and reconciliation cannot create another session", async () => {
  for (const evidence of [{ ...EVIDENCE, provider_status: "In Review" }, { ...EVIDENCE, result_reason: "event_conflict" }]) {
    const s = await setup({ evidence: [evidence] });
    const r = await s.send();
    assert.equal(r.status, 409); assert.deepEqual(await r.json(), { error: "VERIFICATION_IN_REVIEW" });
    assert.equal(s.calls.length, 3);
  }
});
test("an unfinished local session cannot be replaced before its status is updated", async () => {
  const s = await setup({ evidence: [{ ...EVIDENCE, session_id: WORKFLOW_ID }] });
  const r = await s.send();
  assert.equal(r.status, 409); assert.deepEqual(await r.json(), { error: "SESSION_STATE_CHANGED" });
  assert.equal(s.calls.length, 6);
});
test("evidence read failure closes both status and creation", async () => {
  const s = await setup({ evidenceStatus: 500 });
  for (const body of [statusBody, {}]) {
    const r = await s.send(body);
    assert.equal(r.status, 503);
    assert.deepEqual(await r.json(), { error: "VERIFICATION_STATUS_UNAVAILABLE" });
  }
  assert.equal(s.calls.length, 6);
});
test("unsupported action cannot access account data", async () => {
  const s = await setup();
  assert.equal((await s.send({ body: JSON.stringify({ action: "approve" }) })).status, 400);
  assert.equal(s.calls.length, 0);
});

test("www PROD callback returns to the same trusted browser origin", async () => {
  const s = await setup();
  const r = await s.send({ headers: { origin: "https://www.rentulo.com", authorization: "Bearer user-jwt" },
    body: JSON.stringify({ ...CHOICE, callback: "https://evil.test" }) });
  assert.equal(r.status, 200);
  assert.equal(JSON.parse(s.calls[4].init.body).callback, "https://www.rentulo.com/nastaveni.html?didit=return");
});


test("explicit consent is required before provider contact; false, stale and unknown language are denied", async () => {
  for (const body of [{action:"start"},{...CHOICE,consentAccepted:false},{...CHOICE,consentVersion:"old"},{...CHOICE,language:"xx"}]) {
    const s = await setup(); const result=await s.send({body:JSON.stringify(body)});
    assert.equal(result.status,409);assert.deepEqual(await result.json(),{error:"CONSENT_REQUIRED"});
    assert.ok(s.calls.every(call=>!call.url.includes("verification.didit.me")));
  }
});
test("DB denial, invalid consent record or failed persistence never contacts Didit", async()=>{
  for (const options of [{consent:{error:"ERASURE_PENDING"}},{consent:{id:ATTEMPT}},{consentStatus:500}]) {
    const s=await setup(options);assert.ok((await s.send()).status>=400);assert.equal(s.calls.length,4);
    assert.ok(s.calls.every(c=>!c.url.includes("verification.didit.me")));
  }
});
test("resume uses previously persisted consent, not an invented browser timestamp or version",async()=>{
  const s=await setup({evidence:[EVIDENCE],registration:"existing"});
  assert.equal((await s.send({body:JSON.stringify({action:"start",given_at:"fake"})})).status,200);
  assert.equal(JSON.parse(s.calls[3].init.body).p_accepted,false);
  assert.deepEqual(JSON.parse(s.calls[4].init.body).biometric_consent,{given_at:GIVEN,text_version:VERSION+"-cs"});
});
test("provider consent has the exact selected language and server version",async()=>{
  for(const language of ["cs","sk","en","de","pl"]){const s=await setup();assert.equal((await s.send({body:JSON.stringify({...CHOICE,language})})).status,200);assert.equal(JSON.parse(s.calls[4].init.body).biometric_consent.text_version,VERSION+"-"+language);assert.equal(JSON.parse(s.calls[4].init.body).language,language);}
});
test("manual and withdrawal actions are authenticated and scoped to the actor without exposing case IDs",async()=>{
  for(const action of ["manual","withdraw"]){const s=await setup();const res=await s.send({body:JSON.stringify({action,user_id:SESSION_ID,approved:true})});assert.equal(res.status,200);assert.deepEqual(await res.json(),{result:action==="manual"?"manual_requested":"withdrawn"});assert.equal(s.calls.length,3);assert.deepEqual(JSON.parse(s.calls[2].init.body),{p_user_id:USER_ID,p_action:action});}
});
test("privacy action failures never claim success",async()=>{const s=await setup({privacyActionStatus:500});assert.equal((await s.send({body:JSON.stringify({action:"withdraw"})})).status,503);});
test("status only exposes the four boolean privacy flags, never raw case or attempt data",async()=>{const s=await setup({privacy:{...PRIVACY,consentActive:true,cleanupPending:true,manualPending:true,id:ATTEMPT,secret:"raw"}});const res=await s.send(statusBody);assert.deepEqual(await res.json(),{status:"not_started",payoutsReady:false,...PRIVACY,consentActive:true,cleanupPending:true,manualPending:true});});
test("outdated backend privacy status fails closed",async()=>{const s=await setup({privacy:{}});assert.equal((await s.send(statusBody)).status,503);});

test("LIVE activation is opt-in; before approval no new identity processing starts", async()=>{for(const action of ["start","manual"]){const s=await setup({env:{DIDIT_LIVE_ENABLED:undefined}});const r=await s.send({body:JSON.stringify({...CHOICE,action})});assert.equal(r.status,503);assert.equal(s.calls.length,0);assert.deepEqual(await r.json(),{error:"LIVE_NOT_ENABLED"});}});
test("LIVE rejects sandbox or simulated session response",async()=>{for(const patch of [{environment:"sandbox"},{sandbox_scenario:"approved"}]){const s=await setup({session:{...SESSION,...patch}});assert.equal((await s.send()).status,502);assert.ok(!s.calls.some(x=>x.url.endsWith("register_didit_live_session")));}});
