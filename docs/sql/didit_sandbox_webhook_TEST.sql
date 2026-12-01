-- Rentulo / BOD 3 / TEST ONLY. Run in TEST SQL Editor after review.
-- One current Didit session per account. No raw decision, image, URL, DOB or document data.
-- Run the whole script in one transaction. If the deployed profile protection differs
-- from the reviewed repository baseline, stop rather than overwrite unknown logic.
begin;

do $preflight$
declare
  v_source text;
  v_expected text := $baseline$
begin
  if new.id is distinct from old.id
     or new.is_verified is distinct from old.is_verified
     or new.created_at is distinct from old.created_at then
    raise exception 'Protected profile fields cannot be changed';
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

  return new;
end;
$baseline$;
begin
  if not exists (select 1 from vault.decrypted_secrets s
    where s.name = 'rentulo_project_url' and btrim(s.decrypted_secret, '/') = 'https://vspposovhdgvbeukoivh.supabase.co') then
    raise exception 'Didit Sandbox: TEST project only';
  end if;
  if to_regclass('public.didit_verification_sessions') is not null then
    raise exception 'Didit Sandbox: existing deployment; do not overwrite';
  end if;
  select p.prosrc into v_source from pg_proc p
    where p.oid = to_regprocedure('public.protect_profile_update()') and p.prosecdef;
  if regexp_replace(btrim(v_source), '[[:space:]]+', ' ', 'g') is distinct from
     regexp_replace(btrim(v_expected), '[[:space:]]+', ' ', 'g') or not exists (
      select 1 from pg_trigger t where t.tgrelid = 'public.profiles'::regclass
        and t.tgname = 'protect_profile_before_update' and t.tgfoid = to_regprocedure('public.protect_profile_update()')
        and t.tgenabled = 'O' and t.tgtype = 19
    ) then
    raise exception 'Didit Sandbox: existing profile protection differs from reviewed TEST baseline';
  end if;
end;
$preflight$;

create table public.didit_verification_sessions (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  session_id uuid not null unique,
  workflow_id uuid not null,
  provider_status text not null default 'Not Started' check (provider_status in (
    'Not Started', 'In Progress', 'Approved', 'Declined', 'In Review', 'Expired', 'Abandoned', 'Kyc Expired', 'Resubmitted', 'Awaiting User')),
  result_reason text not null default 'not_approved' check (result_reason in (
    'not_approved', 'missing_decision', 'checks_incomplete', 'adult_not_confirmed', 'name_missing', 'name_mismatch', 'eligible', 'event_conflict')),
  registered_at timestamptz not null default clock_timestamp(),
  last_event_id uuid,
  last_event_created_at bigint,
  verified_at timestamptz,
  check ((last_event_id is null) = (last_event_created_at is null)),
  check ((verified_at is not null) = (provider_status = 'Approved' and result_reason = 'eligible'))
);
alter table public.didit_verification_sessions enable row level security;
revoke all on table public.didit_verification_sessions from public, anon, authenticated, service_role;
grant select, insert, update, delete on table public.didit_verification_sessions to service_role;

-- Preserve the existing Stripe/account lifecycle checks and add only Didit protection.
-- Reject self-verification on INSERT as well as UPDATE; revoke verification if the
-- verified identity changes or the account is deactivated. The same lock order is
-- used everywhere: profiles row first, verification session second.
create or replace function public.protect_profile_update()
returns trigger language plpgsql security definer set search_path = ''
as $function$
begin
  if tg_op = 'INSERT' then
    if new.is_verified is distinct from false then
      raise exception 'New profiles must be unverified';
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
end;
$function$;
revoke all on function public.protect_profile_update() from public, anon, authenticated;
grant execute on function public.protect_profile_update() to service_role;
drop trigger protect_profile_before_update on public.profiles;
create trigger protect_profile_before_update before insert or update on public.profiles
for each row execute function public.protect_profile_update();

-- Server-only RPC; invoker rights (service role), not SECURITY DEFINER.
create function public.register_didit_test_session(p_user_id uuid, p_session_id uuid, p_workflow_id uuid)
returns text language plpgsql security invoker set search_path = ''
as $function$
declare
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
end;
$function$;
revoke all on function public.register_didit_test_session(uuid,uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.register_didit_test_session(uuid,uuid,uuid) to service_role;

-- Apply the signed event atomically. No name or DOB retained in the evidence table.
-- created_at (source event time), not the freshly re-signed delivery timestamp,
-- determines order. Duplicates and stale events cannot re-apply older decisions.
create function public.apply_didit_test_result(
  p_user_id uuid, p_session_id uuid, p_workflow_id uuid, p_event_id uuid,
  p_event_created_at bigint, p_provider_status text, p_reason text, p_verified_name text
) returns text language plpgsql security invoker set search_path = ''
as $function$
declare
  v_profile public.profiles%rowtype;
  v_current public.didit_verification_sessions%rowtype;
  v_reason text;
  v_verified boolean;
  v_outcome text := 'applied';
  v_incoming_pending boolean;
  v_existing_pending boolean;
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
  if v_current.last_event_id = p_event_id then return 'duplicate'; end if;
  if v_current.last_event_created_at is not null and p_event_created_at < v_current.last_event_created_at then return 'stale'; end if;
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
  if v_current.last_event_created_at = p_event_created_at then
    if v_current.result_reason = 'event_conflict' then return 'conflict'; end if;
    if v_current.provider_status = p_provider_status and v_current.result_reason = v_reason then return 'duplicate'; end if;
    v_incoming_pending := p_provider_status in ('Not Started','In Progress','Awaiting User');
    v_existing_pending := v_current.provider_status in ('Not Started','In Progress','Awaiting User');
    if v_incoming_pending and not v_existing_pending then return 'stale'; end if;
    -- An unfinished-to-terminal change within the same second is safe. For
    -- contradictory decisions with equal source timestamps fail closed.
    if not v_incoming_pending and not v_existing_pending then
      v_verified := false;
      v_reason := 'event_conflict';
      v_outcome := 'conflict';
    end if;
  end if;
  update public.didit_verification_sessions set
    provider_status = p_provider_status, result_reason = v_reason,
    last_event_id = p_event_id, last_event_created_at = p_event_created_at,
    verified_at = case when v_verified then coalesce(v_current.verified_at, clock_timestamp()) else null end
    where user_id = p_user_id;
  update public.profiles set is_verified = v_verified, updated_at = clock_timestamp()
    where id = p_user_id and is_verified is distinct from v_verified;
  return v_outcome;
end;
$function$;
revoke all on function public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text) from public, anon, authenticated, service_role;
grant execute on function public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text) to service_role;

-- Verify privileges before committing the change. These assertions are read-only.
do $verify$
begin
  if has_table_privilege('authenticated','public.didit_verification_sessions','SELECT,INSERT,UPDATE,DELETE')
     or has_table_privilege('anon','public.didit_verification_sessions','SELECT,INSERT,UPDATE,DELETE')
     or has_function_privilege('authenticated','public.register_didit_test_session(uuid,uuid,uuid)','EXECUTE')
     or has_function_privilege('anon','public.register_didit_test_session(uuid,uuid,uuid)','EXECUTE')
     or has_function_privilege('authenticated','public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text)','EXECUTE')
     or has_function_privilege('anon','public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text)','EXECUTE') then
    raise exception 'Didit: unsafe permissions';
  end if;
end;
$verify$;
notify pgrst, 'reload schema';
commit;
