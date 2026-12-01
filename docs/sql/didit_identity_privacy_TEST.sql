-- Rentulo / identity consent and human review / TEST ONLY.
-- One current verification state. Historical consent/erasure references are restricted.
-- No raw identity data, selfie, document, URL, token or date of birth is retained here.
begin;
do $preflight$
begin
  if not exists (select 1 from vault.decrypted_secrets s where s.name='rentulo_project_url'
      and btrim(s.decrypted_secret,'/')='https://vspposovhdgvbeukoivh.supabase.co') then
    raise exception 'Identity privacy: TEST project only';
  end if;
  if to_regclass('public.didit_verification_sessions') is null or to_regclass('public.gdpr_subject_requests') is null
      or to_regclass('public.gdpr_legal_holds') is null then raise exception 'Identity privacy: prerequisite schema missing'; end if;
  if to_regclass('public.didit_consent_attempts') is not null then raise exception 'Identity privacy: already installed'; end if;
  -- Never treat historic sandbox approvals as new explicit consent. This rollout
  -- expects no successful current identity (the positive E2E is still pending).
  if exists (select 1 from public.didit_verification_sessions s left join public.profiles p on p.id=s.user_id where s.verified_at is not null or p.is_verified is true) then
    raise exception 'Identity privacy: review existing verified TEST sessions before migration';
  end if;
  if (select regexp_replace(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), '[[:space:]]+', '', 'g') from pg_proc p
      where p.oid=to_regprocedure('public.protect_profile_update()')) is distinct from
      regexp_replace(regexp_replace($baseline$begin
  if tg_op = 'INSERT' then
    if new.is_verified is distinct from false then
      raise exception 'New profiles must be unverified';
    end if;
    -- An authenticated user may insert their own profile, but never invent a
    -- Stripe account binding or a trusted payout status on that first write.
    if coalesce(auth.role(), '') <> 'service_role' and session_user <> 'postgres'
       and (new.stripe_connected_account_id is not null
         or new.stripe_connect_status is distinct from 'not_started'
         or new.stripe_connect_details_submitted is distinct from false
         or new.stripe_connect_transfers_enabled is distinct from false
         or new.stripe_connect_updated_at is not null) then
      raise exception using errcode = '42501', message = 'Stripe Connect profile fields can only be changed by the trusted backend';
    end if;
    return new;
  end if;

  if new.id is distinct from old.id
     or new.created_at is distinct from old.created_at then
    raise exception 'Protected profile fields cannot be changed';
  end if;
  if new.is_verified is distinct from old.is_verified
     and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Identity verification can only be changed by the trusted backend';
  end if;

  if coalesce(auth.role(), '') <> 'service_role' and session_user <> 'postgres' then
    if new.account_status is distinct from old.account_status
       or new.deactivation_requested_at is distinct from old.deactivation_requested_at
       or new.deactivated_at is distinct from old.deactivated_at
       or new.anonymized_at is distinct from old.anonymized_at then
      raise exception 'Account lifecycle fields can only be changed by the trusted backend';
    end if;
    if new.stripe_connected_account_id is distinct from old.stripe_connected_account_id
       or new.stripe_connect_status is distinct from old.stripe_connect_status
       or new.stripe_connect_details_submitted is distinct from old.stripe_connect_details_submitted
       or new.stripe_connect_transfers_enabled is distinct from old.stripe_connect_transfers_enabled
       or new.stripe_connect_updated_at is distinct from old.stripe_connect_updated_at then
      raise exception 'Stripe Connect profile fields can only be changed by the trusted backend';
    end if;
  end if;

  -- Case/whitespace-only corrections do not invalidate identity. Preserve accents.
  if lower(regexp_replace(btrim(normalize(new.full_name, NFC)), '[[:space:]]+', ' ', 'g'))
       is distinct from lower(regexp_replace(btrim(normalize(old.full_name, NFC)), '[[:space:]]+', ' ', 'g'))
     or new.account_status is distinct from 'active' then
    delete from public.didit_verification_sessions where user_id = old.id;
    new.is_verified := false;
  end if;
  return new;
end;$baseline$, '--[^\n]*', '', 'g'), '[[:space:]]+', '', 'g') then
    raise exception 'Identity privacy: installed public.protect_profile_update differs from reviewed baseline';
  end if;
  if (select regexp_replace(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), '[[:space:]]+', '', 'g') from pg_proc p
      where p.oid=to_regprocedure('public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text,uuid)')) is distinct from
      regexp_replace(regexp_replace($baseline$declare
  v_profile public.profiles%rowtype;
  v_current public.didit_verification_sessions%rowtype;
  v_reason text;
  v_verified boolean;
  v_outcome text := 'applied';
  v_token uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_user_id is null or p_session_id is null or p_workflow_id is null or p_event_id is null
     or p_event_created_at is null or p_event_created_at <= 0
     or p_provider_status is null or p_provider_status not in ('Not Started','In Progress','Approved','Declined','In Review','Expired','Abandoned','Kyc Expired','Resubmitted','Awaiting User')
     or p_reason is null or p_reason not in ('not_approved','missing_decision','checks_incomplete','adult_not_confirmed','name_missing','eligible') then
    raise exception 'Invalid verification event';
  end if;
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found or v_profile.account_status is distinct from 'active' then return 'account_unavailable'; end if;
  select * into v_current from public.didit_verification_sessions where user_id = p_user_id for update;
  if not found or v_current.session_id <> p_session_id or v_current.workflow_id <> p_workflow_id then return 'unlinked'; end if;
  if p_reconcile_token is not null then
    -- Only the newest in-flight read may complete. Locking the same profile
    -- and session rows also protects against name changes or new sessions.
    if v_current.result_reason <> 'event_conflict'
       or v_current.reconcile_token is distinct from p_reconcile_token
       or v_current.last_event_id is distinct from p_event_id
       or v_current.last_event_created_at is distinct from p_event_created_at then
      return 'superseded';
    end if;
    v_outcome := 'reconciled';
  elsif v_current.last_event_id = p_event_id and v_current.result_reason <> 'event_conflict' then
    return 'duplicate';
  end if;
  v_reason := case when p_provider_status <> 'Approved' then 'not_approved' else p_reason end;
  if v_reason = 'eligible' then
    if p_verified_name is null or char_length(btrim(p_verified_name)) not between 1 and 120 then
      v_reason := 'name_missing';
    elsif lower(regexp_replace(btrim(normalize(p_verified_name, NFC)), '[[:space:]]+', ' ', 'g'))
       is distinct from lower(regexp_replace(btrim(normalize(v_profile.full_name, NFC)), '[[:space:]]+', ' ', 'g')) then
      v_reason := 'name_mismatch';
    end if;
  end if;
  v_verified := p_provider_status = 'Approved' and v_reason = 'eligible';
  if p_reconcile_token is null and v_current.last_event_id is not null then
    if v_current.result_reason <> 'event_conflict'
       and v_current.provider_status = p_provider_status and v_current.result_reason = v_reason then
      return 'duplicate';
    end if;
    -- Do not order conflicting decisions by either of Didit's timestamps.
    -- Preserve the last known provider status, revoke local verification and
    -- issue a fresh token. A failed/retried read is safe; no approval persists.
    v_token := gen_random_uuid();
    update public.didit_verification_sessions set
      result_reason = 'event_conflict', verified_at = null, reconcile_token = v_token,
      last_event_id = p_event_id, last_event_created_at = p_event_created_at
      where user_id = p_user_id;
    update public.profiles set is_verified = false, updated_at = clock_timestamp()
      where id = p_user_id and is_verified is distinct from false;
    return 'reconcile:' || v_token::text;
  end if;
  update public.didit_verification_sessions set
    provider_status = p_provider_status, result_reason = v_reason, reconcile_token = null,
    last_event_id = p_event_id, last_event_created_at = p_event_created_at,
    verified_at = case when v_verified then coalesce(v_current.verified_at, clock_timestamp()) else null end
    where user_id = p_user_id;
  update public.profiles set is_verified = v_verified, updated_at = clock_timestamp()
    where id = p_user_id and is_verified is distinct from v_verified;
  return v_outcome;
end;$baseline$, '--[^\n]*', '', 'g'), '[[:space:]]+', '', 'g') then
    raise exception 'Identity privacy: installed public.apply_didit_test_result differs from reviewed baseline';
  end if;
  if (select regexp_replace(regexp_replace(p.prosrc, '--[^\n]*', '', 'g'), '[[:space:]]+', '', 'g') from pg_proc p
      where p.oid=to_regprocedure('public.register_didit_test_session(uuid,uuid,uuid)')) is distinct from
      regexp_replace(regexp_replace($baseline$declare
  v_profile public.profiles%rowtype;
  v_current public.didit_verification_sessions%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_user_id is null or p_session_id is null or p_workflow_id is null then raise exception 'Invalid session binding'; end if;
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found or v_profile.account_status is distinct from 'active' or v_profile.is_verified is distinct from false then
    return 'account_unavailable';
  end if;
  select * into v_current from public.didit_verification_sessions where user_id = p_user_id for update;
  if found then
    if v_current.session_id = p_session_id then
      if v_current.workflow_id <> p_workflow_id then raise exception 'Invalid workflow binding'; end if;
      if v_current.provider_status = 'In Review' then return 'review_pending'; end if;
      return 'existing';
    end if;
    if v_current.provider_status = 'In Review' then return 'review_pending'; end if;
    delete from public.didit_verification_sessions where user_id = p_user_id;
  end if;
  insert into public.didit_verification_sessions (user_id, session_id, workflow_id)
    values (p_user_id, p_session_id, p_workflow_id);
  return 'registered';
end;$baseline$, '--[^\n]*', '', 'g'), '[[:space:]]+', '', 'g') then
    raise exception 'Identity privacy: installed public.register_didit_test_session differs from reviewed baseline';
  end if;
end;
$preflight$;

create table public.didit_consent_attempts (
  id uuid primary key default gen_random_uuid(),
  -- Intentionally no cascading FK: provider lookup must survive profile deletion.
  user_id uuid not null,
  workflow_id uuid not null,
  session_id uuid unique,
  created_at timestamptz not null default clock_timestamp(),
  consent_version text,
  consent_language text,
  granted_at timestamptz,
  callback_origin text,
  invalidated_at timestamptz,
  withdrawn_at timestamptz,
  erasure_requested_at timestamptz,
  erasure_confirmed_at timestamptz,
  erasure_reviewer text,
  erasure_case_id uuid references public.gdpr_subject_requests(id) on delete set null,
  check ((consent_version is null and consent_language is null and granted_at is null and callback_origin is null)
    or (consent_version is not null and consent_version='rentulo-biometric-v1-2026-12-02' and consent_language is not null and consent_language in ('cs','sk','en','de','pl') and granted_at is not null
        and callback_origin is not null and callback_origin in ('https://rentulo.eu','https://www.rentulo.eu'))),
  check (erasure_confirmed_at is null or (erasure_requested_at is not null and erasure_reviewer is not null)),
  check (withdrawn_at is null or granted_at is not null)
);
create index didit_consent_attempts_user_idx on public.didit_consent_attempts(user_id,created_at desc);
alter table public.didit_consent_attempts enable row level security;
revoke all on table public.didit_consent_attempts from public, anon, authenticated, service_role;
grant select, insert, update on table public.didit_consent_attempts to service_role;

-- Preserve old provider references WITHOUT backdating or inventing consent.
-- Old sessions are not resumed after the consent rollout. Operator reviews the
-- entire stable vendor reference (including previously unregistered attempts).
insert into public.didit_consent_attempts(user_id,workflow_id,session_id,created_at,invalidated_at,erasure_requested_at)
select user_id,workflow_id,session_id,registered_at,clock_timestamp(),clock_timestamp()
from public.didit_verification_sessions;
delete from public.didit_verification_sessions;

alter table public.didit_verification_sessions
  alter column session_id drop not null,
  alter column workflow_id drop not null,
  add column verification_method text not null default 'didit',
  add column consent_id uuid references public.didit_consent_attempts(id),
  add column manual_case_id uuid references public.gdpr_subject_requests(id),
  add column manual_reviewer text,
  add column manual_reviewed_at timestamptz,
  add constraint didit_identity_method_check check (
    (verification_method='didit' and session_id is not null and workflow_id is not null and consent_id is not null
      and manual_case_id is null and manual_reviewer is null and manual_reviewed_at is null)
    or (verification_method='manual' and session_id is null and workflow_id is null and consent_id is null
      and manual_case_id is not null and last_event_id is null and last_event_created_at is null and reconcile_token is null
      and ((provider_status='In Review' and result_reason='not_approved' and manual_reviewer is null and manual_reviewed_at is null)
        or (provider_status in ('Approved','Declined') and manual_reviewer is not null and manual_reviewed_at is not null
          and (provider_status='Approved' and result_reason='eligible' or provider_status='Declined' and result_reason='not_approved')))));

-- Same account lock for begin, register, webhook, withdrawal, manual review and profile changes.
-- No new public RPC; all browser calls go through the existing authenticated Edge Function.
create function public.didit_test_privacy_status(p_user_id uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $function$
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Forbidden' using errcode='42501'; end if;
  return jsonb_build_object(
    'consentActive',exists(select 1 from public.didit_consent_attempts a where a.user_id=p_user_id and a.granted_at is not null and a.withdrawn_at is null and a.erasure_confirmed_at is null),
    'cleanupPending',exists(select 1 from public.didit_consent_attempts a where a.user_id=p_user_id and a.erasure_requested_at is not null and a.erasure_confirmed_at is null),
    'currentConsent',exists(select 1 from public.didit_verification_sessions s join public.didit_consent_attempts a on a.id=s.consent_id where s.user_id=p_user_id and a.withdrawn_at is null and a.invalidated_at is null and a.erasure_requested_at is null),
    'manualPending',exists(select 1 from public.didit_verification_sessions s where s.user_id=p_user_id and s.verification_method='manual' and s.provider_status='In Review'));
end;
$function$;

create function public.begin_didit_test_consent(p_user_id uuid,p_workflow_id uuid,p_version text,p_language text,p_origin text,p_accepted boolean)
returns jsonb language plpgsql security invoker set search_path = '' as $function$
declare v_profile public.profiles%rowtype; v_current public.didit_verification_sessions%rowtype; v_attempt public.didit_consent_attempts%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Forbidden' using errcode='42501'; end if;
  if p_user_id is null or p_workflow_id is null or p_origin is null or p_origin not in ('https://rentulo.eu','https://www.rentulo.eu') then raise exception 'Invalid consent request'; end if;
  select * into v_profile from public.profiles where id=p_user_id for update;
  if not found or v_profile.account_status is distinct from 'active' or v_profile.is_verified is distinct from false then return jsonb_build_object('error','ACCOUNT_UNAVAILABLE'); end if;
  if exists(select 1 from public.didit_consent_attempts where user_id=p_user_id and erasure_requested_at is not null and erasure_confirmed_at is null) then return jsonb_build_object('error','ERASURE_PENDING'); end if;
  select * into v_current from public.didit_verification_sessions where user_id=p_user_id for update;
  if found and (v_current.provider_status='In Review' or v_current.result_reason='event_conflict') then return jsonb_build_object('error','VERIFICATION_IN_REVIEW'); end if;
  if v_current.verification_method='didit' and v_current.provider_status in ('Not Started','In Progress','Awaiting User','Resubmitted') then
    select * into v_attempt from public.didit_consent_attempts where id=v_current.consent_id and user_id=p_user_id;
    if not found or v_attempt.withdrawn_at is not null or v_attempt.invalidated_at is not null or v_attempt.erasure_requested_at is not null or v_attempt.workflow_id is distinct from p_workflow_id then return jsonb_build_object('error','CONSENT_REQUIRED'); end if;
  else
    -- Recover a timed-out create using the same stable request body/idempotency key.
    select * into v_attempt from public.didit_consent_attempts where user_id=p_user_id and session_id is null and invalidated_at is null and withdrawn_at is null and erasure_requested_at is null order by created_at desc limit 1 for update;
    if found then
      if v_attempt.workflow_id is distinct from p_workflow_id or v_attempt.created_at < clock_timestamp()-interval '23 hours' then
        update public.didit_consent_attempts set invalidated_at=clock_timestamp(),erasure_requested_at=clock_timestamp() where id=v_attempt.id;
        return jsonb_build_object('error','ERASURE_PENDING');
      end if;
    else
      if p_accepted is distinct from true or p_version is distinct from 'rentulo-biometric-v1-2026-12-02' or p_language is null or p_language not in ('cs','sk','en','de','pl') then return jsonb_build_object('error','CONSENT_REQUIRED'); end if;
      insert into public.didit_consent_attempts(user_id,workflow_id,consent_version,consent_language,granted_at,callback_origin)
        values(p_user_id,p_workflow_id,'rentulo-biometric-v1-2026-12-02',p_language,date_trunc('milliseconds',clock_timestamp()),p_origin) returning * into v_attempt;
    end if;
  end if;
  return jsonb_build_object('id',v_attempt.id,'given_at',v_attempt.granted_at,'language',v_attempt.consent_language,'version',v_attempt.consent_version,'origin',v_attempt.callback_origin,'session_id',v_attempt.session_id);
end;
$function$;

-- The old registration entry point could bind sessions without consent. Remove it.
drop function public.register_didit_test_session(uuid,uuid,uuid);
create function public.register_didit_test_session(p_user_id uuid,p_session_id uuid,p_workflow_id uuid,p_consent_id uuid)
returns text language plpgsql security invoker set search_path = '' as $function$
declare v_profile public.profiles%rowtype; v_current public.didit_verification_sessions%rowtype; v_attempt public.didit_consent_attempts%rowtype;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Forbidden' using errcode='42501'; end if;
  if p_user_id is null or p_session_id is null or p_workflow_id is null or p_consent_id is null then raise exception 'Invalid session binding'; end if;
  select * into v_profile from public.profiles where id=p_user_id for update;
  select * into v_attempt from public.didit_consent_attempts where id=p_consent_id and user_id=p_user_id and workflow_id=p_workflow_id for update;
  if not found or v_attempt.granted_at is null then return 'consent_required'; end if;
  -- A provider may return an old session or create a replacement. Never attach
  -- another attempt to new consent. Preserve the stable vendor lookup for cleanup.
  if (v_attempt.session_id is not null and v_attempt.session_id is distinct from p_session_id)
     or exists(select 1 from public.didit_consent_attempts a where a.session_id=p_session_id and a.id<>p_consent_id) then
    update public.didit_consent_attempts set invalidated_at=coalesce(invalidated_at,clock_timestamp()),erasure_requested_at=coalesce(erasure_requested_at,clock_timestamp()),erasure_confirmed_at=null,erasure_reviewer=null where id=p_consent_id;
    -- Record a newly observed provider id even if it is not eligible for approval.
    insert into public.didit_consent_attempts(user_id,workflow_id,session_id,invalidated_at,erasure_requested_at)
      values(p_user_id,p_workflow_id,p_session_id,clock_timestamp(),clock_timestamp()) on conflict(session_id) do nothing;
    return 'session_changed';
  end if;
  update public.didit_consent_attempts set session_id=p_session_id where id=p_consent_id;
  if v_attempt.withdrawn_at is not null or v_attempt.invalidated_at is not null or v_attempt.erasure_requested_at is not null
     or v_profile.id is null or v_profile.account_status is distinct from 'active' then
    update public.didit_consent_attempts set invalidated_at=coalesce(invalidated_at,clock_timestamp()),erasure_requested_at=coalesce(erasure_requested_at,clock_timestamp()),erasure_confirmed_at=null,erasure_reviewer=null where id=p_consent_id;
    return 'account_unavailable';
  end if;
  select * into v_current from public.didit_verification_sessions where user_id=p_user_id for update;
  if found and v_current.verification_method='didit' and v_current.session_id=p_session_id and v_current.consent_id=p_consent_id then
    if v_current.provider_status in ('Not Started','In Progress','Awaiting User','Resubmitted') and v_profile.is_verified is false then return 'existing'; end if;
    return 'review_pending';
  end if;
  if v_profile.is_verified is distinct from false or (v_current.user_id is not null and (v_current.provider_status in ('In Review','Not Started','In Progress','Awaiting User','Resubmitted') or v_current.result_reason='event_conflict')) then
    update public.didit_consent_attempts set invalidated_at=clock_timestamp(),erasure_requested_at=clock_timestamp() where id=p_consent_id;
    return 'review_pending';
  end if;
  delete from public.didit_verification_sessions where user_id=p_user_id;
  insert into public.didit_verification_sessions(user_id,session_id,workflow_id,consent_id) values(p_user_id,p_session_id,p_workflow_id,p_consent_id);
  return 'registered';
end;
$function$;

-- Explicit withdrawal and real human-review requests reuse the existing GDPR register.
create function public.request_didit_test_privacy_action(p_user_id uuid,p_action text)
returns text language plpgsql security invoker set search_path = '' as $function$
declare v_profile public.profiles%rowtype; v_current public.didit_verification_sessions%rowtype; v_case uuid; v_erasure uuid;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'Forbidden' using errcode='42501'; end if;
  if p_user_id is null or p_action is null or p_action not in ('withdraw','manual') then raise exception 'Invalid privacy action'; end if;
  select * into v_profile from public.profiles where id=p_user_id for update;
  if not found or v_profile.account_status is distinct from 'active' then return 'account_unavailable'; end if;
  select * into v_current from public.didit_verification_sessions where user_id=p_user_id for update;
  if p_action='manual' and v_profile.is_verified is true then return 'already_verified'; end if;
  -- A manual choice also withdraws consent for previous biometric attempts.
  if exists(select 1 from public.didit_consent_attempts where user_id=p_user_id and erasure_confirmed_at is null) then
    select id into v_erasure from public.gdpr_subject_requests where subject_user_id=p_user_id and request_kind='erasure' and status not in ('closed','refused') and decision_reason='didit_biometric_withdrawal' order by received_at desc limit 1;
    if not found then
      insert into public.gdpr_subject_requests(subject_user_id,request_kind,status,decision_reason)
        values(p_user_id,'erasure','in_progress','didit_biometric_withdrawal') returning id into v_erasure;
    end if;
    update public.didit_consent_attempts set withdrawn_at=case when granted_at is not null then coalesce(withdrawn_at,clock_timestamp()) else null end,
      invalidated_at=coalesce(invalidated_at,clock_timestamp()),erasure_requested_at=coalesce(erasure_requested_at,clock_timestamp()),erasure_case_id=v_erasure
      where user_id=p_user_id and erasure_confirmed_at is null;
  end if;
  -- The completed, minimal proof may remain on its separately documented basis.
  -- Pending/failed Didit attempts are stopped locally and can never unlock an account.
  if v_current.verification_method='didit' and v_profile.is_verified is not true then
    delete from public.didit_verification_sessions where user_id=p_user_id;
  end if;
  if p_action='manual' then
    if v_current.verification_method='manual' and v_current.provider_status='In Review' then return 'manual_requested'; end if;
    insert into public.gdpr_subject_requests(subject_user_id,request_kind,status,decision_reason)
      values(p_user_id,'other','received','didit_manual_review_requested') returning id into v_case;
    delete from public.didit_verification_sessions where user_id=p_user_id;
    insert into public.didit_verification_sessions(user_id,verification_method,provider_status,manual_case_id)
      values(p_user_id,'manual','In Review',v_case);
    return 'manual_requested';
  end if;
  return 'withdrawn';
end;
$function$;

-- Operator-only completion, NOT an Edge endpoint and NOT callable by service_role.
-- Human checks the original document live, without recording or automated face
-- matching, verifies account control and logs only factual boolean attestations.
create function public.complete_didit_test_manual_review(p_case_id uuid,p_reviewer text,p_expected_updated_at timestamptz,p_approved boolean,p_document_valid boolean,p_adult_confirmed boolean,p_name_matches boolean)
returns text language plpgsql security invoker set search_path = '' as $function$
declare v_case public.gdpr_subject_requests%rowtype; v_profile public.profiles%rowtype; v_current public.didit_verification_sessions%rowtype;
begin
  if current_user <> 'postgres' or session_user <> 'postgres' then raise exception 'Operator only' using errcode='42501'; end if;
  if p_reviewer is null or char_length(btrim(p_reviewer)) not between 3 and 80 or p_approved is null or p_expected_updated_at is null then raise exception 'Invalid review evidence'; end if;
  select * into v_case from public.gdpr_subject_requests where id=p_case_id;
  if not found or v_case.subject_user_id is null then raise exception 'Review case not found'; end if;
  select * into v_profile from public.profiles where id=v_case.subject_user_id for update;
  if not found or v_profile.account_status is distinct from 'active' or v_profile.is_verified is distinct from false or v_profile.updated_at is distinct from p_expected_updated_at then raise exception 'Profile changed or unavailable'; end if;
  select * into v_case from public.gdpr_subject_requests where id=p_case_id for update;
  if v_case.subject_user_id is distinct from v_profile.id or v_case.request_kind is distinct from 'other' or v_case.status not in ('received','verifying','in_progress') or v_case.decision_reason is distinct from 'didit_manual_review_requested' or v_case.identity_verified_at is null then raise exception 'Pending review and verified account control required'; end if;
  select * into v_current from public.didit_verification_sessions where user_id=v_profile.id for update;
  if not found or v_current.verification_method is distinct from 'manual' or v_current.provider_status is distinct from 'In Review' or v_current.manual_case_id is distinct from p_case_id then raise exception 'Manual review no longer current'; end if;
  if p_approved and (p_document_valid is distinct from true or p_adult_confirmed is distinct from true or p_name_matches is distinct from true or nullif(btrim(v_profile.full_name),'') is null) then raise exception 'All required identity checks must be confirmed'; end if;
  update public.didit_verification_sessions set provider_status=case when p_approved then 'Approved' else 'Declined' end,
    result_reason=case when p_approved then 'eligible' else 'not_approved' end,manual_reviewer=btrim(p_reviewer),manual_reviewed_at=clock_timestamp(),
    verified_at=case when p_approved then clock_timestamp() else null end where user_id=v_profile.id;
  update public.profiles set is_verified=p_approved,updated_at=clock_timestamp() where id=v_profile.id;
  -- Not closed until the operator actually notifies the person. No false responded_at.
  update public.gdpr_subject_requests set status='in_progress',decision_reason=case when p_approved then 'Manual identity approved; notify user. Reviewer: ' else 'Manual identity declined; notify user. Reviewer: ' end || btrim(p_reviewer) where id=p_case_id;
  return case when p_approved then 'approved' else 'declined' end;
end;
$function$;

-- Confirmation of provider erasure is also operator-only, after checking the whole
-- stable vendor reference, outstanding creates, templates and any legal exception.
create function public.confirm_didit_test_erasure(p_user_id uuid,p_reviewer text,p_all_sessions_checked boolean,p_templates_checked boolean)
returns integer language plpgsql security invoker set search_path = '' as $function$
declare v_count integer; v_id uuid; v_case_ids uuid[];
begin
  if current_user <> 'postgres' or session_user <> 'postgres' then raise exception 'Operator only' using errcode='42501'; end if;
  if p_user_id is null or p_reviewer is null or char_length(btrim(p_reviewer)) not between 3 and 80 or p_all_sessions_checked is distinct from true or p_templates_checked is distinct from true then raise exception 'Provider erasure evidence required'; end if;
  -- Follow the existing retention lock order (global hold lock, then profile).
  perform pg_advisory_xact_lock(860808,20261020);
  perform 1 from public.profiles where id=p_user_id for update;
  -- Ensure any concurrent create has had time to return; unknown attempts require
  -- a full provider search, not just a local absence. Never confirm blindly.
  if exists(select 1 from public.didit_consent_attempts where user_id=p_user_id and erasure_requested_at is not null and erasure_confirmed_at is null and erasure_requested_at>clock_timestamp()-interval '2 minutes') then raise exception 'Recent withdrawal: reconcile any in-flight provider request first'; end if;
  if exists(select 1 from public.gdpr_legal_holds h where h.released_at is null and (
      h.user_id=p_user_id or exists(select 1 from public.offers o where o.id=h.offer_id and o.owner_id=p_user_id)
      or exists(select 1 from public.reservations r where r.id=h.reservation_id and (r.owner_id=p_user_id or r.renter_id=p_user_id)))) then
    raise exception 'Review legal hold before confirming erasure';
  end if;
  if not exists(select 1 from public.didit_consent_attempts where user_id=p_user_id and erasure_requested_at is not null and erasure_confirmed_at is null) then return 0; end if;
  -- Ensure a case exists even for a profile-name change or a legacy cleanup.
  select id into v_id from public.gdpr_subject_requests where subject_user_id=p_user_id and request_kind='erasure' and status not in ('closed','refused') and decision_reason='didit_biometric_withdrawal' order by received_at desc limit 1;
  if not found then
    insert into public.gdpr_subject_requests(subject_user_id,request_kind,status,decision_reason)
      values((select id from public.profiles where id=p_user_id),'erasure','in_progress','didit_biometric_withdrawal') returning id into v_id;
  end if;
  with confirmed as (
    update public.didit_consent_attempts set erasure_confirmed_at=clock_timestamp(),erasure_reviewer=btrim(p_reviewer),erasure_case_id=coalesce(erasure_case_id,v_id)
      where user_id=p_user_id and erasure_requested_at is not null and erasure_confirmed_at is null returning erasure_case_id
  ) select count(*)::integer,array_agg(distinct erasure_case_id) into v_count,v_case_ids from confirmed;
  delete from public.didit_verification_sessions s using public.profiles p, public.didit_consent_attempts a
    where p.id=p_user_id and p.is_verified is false and s.user_id=p.id and s.verification_method='didit'
      and a.id=s.consent_id and a.erasure_confirmed_at is not null;
  if v_count>0 then
    update public.gdpr_subject_requests set decision_reason='Didit erasure confirmed; notify user if requested. Reviewer: '||btrim(p_reviewer)
      where id=any(v_case_ids) and status not in ('closed','refused');
  end if;
  return v_count;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_profile_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' then
    if new.is_verified is distinct from false then
      raise exception 'New profiles must be unverified';
    end if;
    -- An authenticated user may insert their own profile, but never invent a
    -- Stripe account binding or a trusted payout status on that first write.
    if coalesce(auth.role(), '') <> 'service_role' and session_user <> 'postgres'
       and (new.stripe_connected_account_id is not null
         or new.stripe_connect_status is distinct from 'not_started'
         or new.stripe_connect_details_submitted is distinct from false
         or new.stripe_connect_transfers_enabled is distinct from false
         or new.stripe_connect_updated_at is not null) then
      raise exception using errcode = '42501', message = 'Stripe Connect profile fields can only be changed by the trusted backend';
    end if;
    return new;
  end if;

  if new.id is distinct from old.id
     or new.created_at is distinct from old.created_at then
    raise exception 'Protected profile fields cannot be changed';
  end if;
  if new.is_verified is distinct from old.is_verified
     and coalesce(auth.role(), '') <> 'service_role'
     and not (session_user = 'postgres' and exists (select 1 from public.didit_verification_sessions s
       where s.user_id=old.id and s.verification_method='manual' and s.manual_reviewed_at is not null
       and s.manual_reviewer is not null and s.provider_status=case when new.is_verified then 'Approved' else 'Declined' end)) then
    raise exception 'Identity verification can only be changed by the trusted backend';
  end if;

  if coalesce(auth.role(), '') <> 'service_role' and session_user <> 'postgres' then
    if new.account_status is distinct from old.account_status
       or new.deactivation_requested_at is distinct from old.deactivation_requested_at
       or new.deactivated_at is distinct from old.deactivated_at
       or new.anonymized_at is distinct from old.anonymized_at then
      raise exception 'Account lifecycle fields can only be changed by the trusted backend';
    end if;
    if new.stripe_connected_account_id is distinct from old.stripe_connected_account_id
       or new.stripe_connect_status is distinct from old.stripe_connect_status
       or new.stripe_connect_details_submitted is distinct from old.stripe_connect_details_submitted
       or new.stripe_connect_transfers_enabled is distinct from old.stripe_connect_transfers_enabled
       or new.stripe_connect_updated_at is distinct from old.stripe_connect_updated_at then
      raise exception 'Stripe Connect profile fields can only be changed by the trusted backend';
    end if;
  end if;

  -- Case/whitespace-only corrections do not invalidate identity. Preserve accents.
  if lower(regexp_replace(btrim(normalize(new.full_name, NFC)), '[[:space:]]+', ' ', 'g'))
       is distinct from lower(regexp_replace(btrim(normalize(old.full_name, NFC)), '[[:space:]]+', ' ', 'g'))
     or new.account_status is distinct from 'active' then
    update public.didit_consent_attempts set invalidated_at=coalesce(invalidated_at,clock_timestamp()),
      erasure_requested_at=coalesce(erasure_requested_at,clock_timestamp())
      where user_id=old.id and erasure_confirmed_at is null;
    -- A pending human review is no longer valid after a substantive name change.
    update public.gdpr_subject_requests set decision_reason='Profile changed; review invalidated; notify user.'
      where id in (select manual_case_id from public.didit_verification_sessions where user_id=old.id and verification_method='manual' and provider_status='In Review') and status not in ('closed','refused');
    delete from public.didit_verification_sessions where user_id = old.id;
    new.is_verified := false;
  end if;
  return new;
end;
$function$;

create or replace function public.apply_didit_test_result(
  p_user_id uuid, p_session_id uuid, p_workflow_id uuid, p_event_id uuid,
  p_event_created_at bigint, p_provider_status text, p_reason text, p_verified_name text,
  p_reconcile_token uuid default null
) returns text language plpgsql security invoker set search_path = ''
as $function$
declare
  v_profile public.profiles%rowtype;
  v_current public.didit_verification_sessions%rowtype;
  v_reason text;
  v_verified boolean;
  v_outcome text := 'applied';
  v_token uuid;
begin
  if coalesce(auth.role(), '') <> 'service_role' then raise exception 'Forbidden' using errcode = '42501'; end if;
  if p_user_id is null or p_session_id is null or p_workflow_id is null or p_event_id is null
     or p_event_created_at is null or p_event_created_at <= 0
     or p_provider_status is null or p_provider_status not in ('Not Started','In Progress','Approved','Declined','In Review','Expired','Abandoned','Kyc Expired','Resubmitted','Awaiting User')
     or p_reason is null or p_reason not in ('not_approved','missing_decision','checks_incomplete','adult_not_confirmed','name_missing','eligible') then
    raise exception 'Invalid verification event';
  end if;
  select * into v_profile from public.profiles where id = p_user_id for update;
  if not found or v_profile.account_status is distinct from 'active' then return 'account_unavailable'; end if;
  select * into v_current from public.didit_verification_sessions where user_id = p_user_id for update;
  if not found or v_current.verification_method is distinct from 'didit'
     or v_current.session_id is distinct from p_session_id or v_current.workflow_id is distinct from p_workflow_id then return 'unlinked'; end if;
  if not exists(select 1 from public.didit_consent_attempts a where a.id=v_current.consent_id and a.user_id=p_user_id
       and a.session_id=p_session_id and a.workflow_id=p_workflow_id and a.granted_at is not null
       and a.withdrawn_at is null and a.invalidated_at is null and a.erasure_requested_at is null) then return 'unlinked'; end if;
  if p_reconcile_token is not null then
    -- Only the newest in-flight read may complete. Locking the same profile
    -- and session rows also protects against name changes or new sessions.
    if v_current.result_reason <> 'event_conflict'
       or v_current.reconcile_token is distinct from p_reconcile_token
       or v_current.last_event_id is distinct from p_event_id
       or v_current.last_event_created_at is distinct from p_event_created_at then
      return 'superseded';
    end if;
    v_outcome := 'reconciled';
  elsif v_current.last_event_id = p_event_id and v_current.result_reason <> 'event_conflict' then
    return 'duplicate';
  end if;
  v_reason := case when p_provider_status <> 'Approved' then 'not_approved' else p_reason end;
  if v_reason = 'eligible' then
    if p_verified_name is null or char_length(btrim(p_verified_name)) not between 1 and 120 then
      v_reason := 'name_missing';
    elsif lower(regexp_replace(btrim(normalize(p_verified_name, NFC)), '[[:space:]]+', ' ', 'g'))
       is distinct from lower(regexp_replace(btrim(normalize(v_profile.full_name, NFC)), '[[:space:]]+', ' ', 'g')) then
      v_reason := 'name_mismatch';
    end if;
  end if;
  v_verified := p_provider_status = 'Approved' and v_reason = 'eligible';
  if p_reconcile_token is null and v_current.last_event_id is not null then
    if v_current.result_reason <> 'event_conflict'
       and v_current.provider_status = p_provider_status and v_current.result_reason = v_reason then
      return 'duplicate';
    end if;
    -- Do not order conflicting decisions by either of Didit's timestamps.
    -- Preserve the last known provider status, revoke local verification and
    -- issue a fresh token. A failed/retried read is safe; no approval persists.
    v_token := gen_random_uuid();
    update public.didit_verification_sessions set
      result_reason = 'event_conflict', verified_at = null, reconcile_token = v_token,
      last_event_id = p_event_id, last_event_created_at = p_event_created_at
      where user_id = p_user_id;
    update public.profiles set is_verified = false, updated_at = clock_timestamp()
      where id = p_user_id and is_verified is distinct from false;
    return 'reconcile:' || v_token::text;
  end if;
  update public.didit_verification_sessions set
    provider_status = p_provider_status, result_reason = v_reason, reconcile_token = null,
    last_event_id = p_event_id, last_event_created_at = p_event_created_at,
    verified_at = case when v_verified then coalesce(v_current.verified_at, clock_timestamp()) else null end
    where user_id = p_user_id;
  update public.profiles set is_verified = v_verified, updated_at = clock_timestamp()
    where id = p_user_id and is_verified is distinct from v_verified;
  return v_outcome;
end;
$function$;

create function public.didit_flag_profile_erasure()
returns trigger language plpgsql security definer set search_path = '' as $function$
begin
  update public.didit_consent_attempts set invalidated_at=coalesce(invalidated_at,clock_timestamp()),erasure_requested_at=coalesce(erasure_requested_at,clock_timestamp())
    where user_id=old.id and erasure_confirmed_at is null;
  return old;
end;
$function$;
revoke all on function public.didit_flag_profile_erasure() from public,anon,authenticated,service_role;
create trigger didit_flag_profile_erasure_before_delete before delete on public.profiles for each row execute function public.didit_flag_profile_erasure();
revoke all on function public.didit_test_privacy_status(uuid) from public,anon,authenticated,service_role;
grant execute on function public.didit_test_privacy_status(uuid) to service_role;
revoke all on function public.begin_didit_test_consent(uuid,uuid,text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.begin_didit_test_consent(uuid,uuid,text,text,text,boolean) to service_role;
revoke all on function public.register_didit_test_session(uuid,uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.register_didit_test_session(uuid,uuid,uuid,uuid) to service_role;
revoke all on function public.request_didit_test_privacy_action(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.request_didit_test_privacy_action(uuid,text) to service_role;
revoke all on function public.complete_didit_test_manual_review(uuid,text,timestamptz,boolean,boolean,boolean,boolean) from public,anon,authenticated,service_role;
revoke all on function public.confirm_didit_test_erasure(uuid,text,boolean,boolean) from public,anon,authenticated,service_role;

do $verify$
declare v_fn text;
begin
  if has_table_privilege('authenticated','public.didit_consent_attempts','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('anon','public.didit_consent_attempts','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('authenticated','public.didit_verification_sessions','SELECT,INSERT,UPDATE,DELETE') or has_table_privilege('anon','public.didit_verification_sessions','SELECT,INSERT,UPDATE,DELETE') then raise exception 'Identity privacy: unsafe table grants'; end if;
  foreach v_fn in array array['public.didit_test_privacy_status(uuid)','public.begin_didit_test_consent(uuid,uuid,text,text,text,boolean)','public.register_didit_test_session(uuid,uuid,uuid,uuid)','public.request_didit_test_privacy_action(uuid,text)','public.complete_didit_test_manual_review(uuid,text,timestamptz,boolean,boolean,boolean,boolean)','public.confirm_didit_test_erasure(uuid,text,boolean,boolean)'] loop
    if has_function_privilege('anon',v_fn,'EXECUTE') or has_function_privilege('authenticated',v_fn,'EXECUTE') then raise exception 'Identity privacy: unsafe RPC grants'; end if;
  end loop;
  if has_function_privilege('service_role','public.complete_didit_test_manual_review(uuid,text,timestamptz,boolean,boolean,boolean,boolean)','EXECUTE') or has_function_privilege('service_role','public.confirm_didit_test_erasure(uuid,text,boolean,boolean)','EXECUTE') then raise exception 'Identity privacy: unsafe operator grants'; end if;
end;
$verify$;
notify pgrst,'reload schema';
commit;
