"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname,"..");
const read = f => fs.readFileSync(path.join(root,f),"utf8");
const sql = read("supabase/prod-release-20261202-didit/didit_identity_PROD.sql");
const actual = sql;
function fn(name) {
  const start = actual.toLowerCase().search(new RegExp(`^create(?: or replace)? function public\\.${name}\\(`,"im"));
  assert.ok(start >= 0,name);
  const end = actual.indexOf("$function$;",start);
  assert.ok(end > start,name);
  return actual.slice(start,end);
}
test("consent evidence is restricted and timestamps are server generated, no invented historic consent",()=>{
  const table=actual.slice(actual.indexOf("create table public.didit_consent_attempts"),actual.indexOf("create index didit_consent_attempts_user_idx"));
  assert.match(table,/user_id uuid not null/); assert.doesNotMatch(table,/user_id uuid[^\n]*references/);
  assert.doesNotMatch(table,/\b(document_number|selfie|birth_date|date_of_birth|face_template|access_token|session_url|full_name)\s+(text|jsonb|date|bytea)/i);
  assert.match(actual,/alter table public\.didit_consent_attempts enable row level security/);
  assert.match(actual,/revoke all on table public\.didit_consent_attempts from public, anon, authenticated, service_role/);
  assert.match(actual,/grant select, insert, update on table public\.didit_consent_attempts to service_role/);
  assert.match(fn("begin_didit_live_consent"),/p_accepted is distinct from true/);
  assert.match(fn("begin_didit_live_consent"),/date_trunc\('milliseconds',clock_timestamp\(\)\)/);
  assert.doesNotMatch(actual,/from public\.didit_verification_sessions;\s*delete from public\.didit_verification_sessions;/);
});
test("withdrawal and profile invalidation prevent late provider decisions",()=>{
  const action=fn("request_didit_live_privacy_action"), apply=fn("apply_didit_live_result");
  assert.match(action,/withdrawn_at=case when granted_at is not null/);
  assert.match(action,/erasure_requested_at=coalesce/);
  assert.match(action,/v_profile\.is_verified is not true/);
  assert.match(apply,/a\.withdrawn_at is null and a\.invalidated_at is null and a\.erasure_requested_at is null/);
  assert.match(fn("protect_profile_update"),/new\.is_verified := false/);
  assert.match(fn("didit_flag_profile_erasure"),/erasure_requested_at=coalesce/);
});
test("manual review requires verified account control, current evidence and all factual checks; never exposed to client or service role",()=>{
  const m=fn("complete_didit_live_manual_review");
  assert.match(m,/current_user <> 'postgres' or session_user <> 'postgres'/);
  assert.match(m,/v_case\.identity_verified_at is null/);
  assert.match(m,/v_profile\.updated_at is distinct from p_expected_updated_at/);
  assert.match(m,/p_document_valid is distinct from true or p_adult_confirmed is distinct from true or p_name_matches is distinct from true/);
  assert.match(actual,/revoke all on function public\.complete_didit_live_manual_review\([^)]*\) from public,anon,authenticated,service_role/);
  assert.match(fn("request_didit_live_privacy_action"),/values\(p_user_id,'manual','In Review',v_case\)/);
});
test("erasure confirmation is operator-only, requires actual evidence and respects legal holds",()=>{
  const e=fn("confirm_didit_live_erasure");
  assert.match(e,/current_user <> 'postgres' or session_user <> 'postgres'/);
  assert.match(e,/p_all_sessions_checked is distinct from true or p_templates_checked is distinct from true/);
  assert.match(e,/pg_advisory_xact_lock\(860808,20261020\)/);
  assert.match(e,/h\.user_id=p_user_id/);assert.match(e,/o\.owner_id=p_user_id/);assert.match(e,/r\.owner_id=p_user_id or r\.renter_id=p_user_id/);
  assert.match(e,/erasure_reviewer=btrim\(p_reviewer\)/);
  assert.match(e,/where id=any\(v_case_ids\)/);
  assert.match(actual,/revoke all on function public\.confirm_didit_live_erasure\([^)]*\) from public,anon,authenticated,service_role/);
});
