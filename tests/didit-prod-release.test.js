"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const sql = fs.readFileSync(path.join(__dirname,"../supabase/prod-release-20261202-didit/didit_identity_PROD.sql"),"utf8");
function fn(name) {const m=sql.match(new RegExp("^create(?: or replace)? function public\\."+name+"\\([\\s\\S]*?\\$function\\$;","im"));assert.ok(m,name);return m[0];}
test("fresh PROD release is atomic, guarded and preserves old financial and legal evidence",()=>{
 assert.match(sql,/\bbegin;/i); assert.match(sql,/commit;\s*$/i);
 assert.match(sql,/https:\/\/tfvgxrdjrpicgtvovehl\.supabase\.co/);
 assert.doesNotMatch(sql,/vspposovhdgvbeukoivh|rentulo\.eu|didit_test_/);
 for(const name of ["protect_profile_update","platform_offer_activity_guard","prepare_reservation_insert"]) assert.ok(sql.includes(`installed ${name} differs from reviewed PROD baseline`));
 assert.match(sql,/existing verified profiles require individual review/);
 assert.doesNotMatch(sql,/\b(?:delete from|update|truncate|drop table)\s+(?:public\.)?(?:reservations|offers|gdpr_terms_acceptances)\b/i);
 assert.doesNotMatch(sql,/create trigger [^\n]*offer_activity_guard/i);
});
test("existing publication trigger retains moderation and requires identity plus recent Stripe readiness",()=>{
 const s=fn("platform_offer_activity_guard");
 assert.match(s,/RENTULO_OFFER_MODERATED/);assert.match(s,/rentulo\.platform_admin_reason/);
 assert.match(s,/NEW\.status = 'deleted'::public\.offer_status/);
 assert.equal((s.match(/RENTULO_IDENTITY_VERIFICATION_REQUIRED/g)||[]).length,1);
 assert.equal((s.match(/RENTULO_PAYOUT_SETUP_REQUIRED/g)||[]).length,1);
 assert.match(s,/TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status/);
 assert.match(s,/stripe_connect_updated_at >= now\(\) - interval '15 minutes'/);
 assert.match(s,/s\.provider_status = 'Approved'\s+and s\.result_reason = 'eligible'/);
});
test("new bookings retain existing 10 percent, minimum 70 CZK, two-hour lock and contact rules",()=>{
 const s=fn("prepare_reservation_insert");
 assert.match(s,/pg_advisory_xact_lock\(hashtext\(new\.offer_id::text\)\)/);
 assert.match(s,/has_offer_reservation_time_conflict/);
 assert.match(s,/new\.platform_fee_percent := 10;/);
 assert.match(s,/round\(new\.total_price \* new\.platform_fee_percent \/ 100\.0\)::integer,\s*70/);
 assert.match(s,/new\.contact_visible := false/);assert.match(s,/new\.contact_visible_after_payment := false/);
 assert.match(s,/v_renter_profile\.is_verified is distinct from true/);
 assert.doesNotMatch(s,/stripe_connect_status/);
});
test("result RPC trusts current consent, rejects late and conflicting decisions, and is service-only",()=>{
 const s=fn("apply_didit_live_result");
 assert.match(s,/security invoker set search_path = ''/i);
 assert.match(s,/a\.withdrawn_at is null and a\.invalidated_at is null and a\.erasure_requested_at is null/);
 assert.match(s,/return 'superseded'/);assert.match(s,/v_current\.reconcile_token is distinct from p_reconcile_token/);
 assert.match(s,/result_reason = 'event_conflict', verified_at = null/);assert.match(s,/v_reason := 'name_mismatch'/);
 assert.match(sql,/grant execute on function public\.apply_didit_live_result\(uuid,uuid,uuid,uuid,bigint,text,text,text,uuid\) to service_role/);
 assert.match(sql,/revoke all on function public\.apply_didit_live_result\(uuid,uuid,uuid,uuid,bigint,text,text,text,uuid\) from public,anon,authenticated,service_role/);
});
