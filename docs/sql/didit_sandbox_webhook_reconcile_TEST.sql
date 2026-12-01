-- Rentulo / BOD 3 / TEST ONLY. Follow-up to didit_sandbox_webhook_TEST.sql.
-- Apply once to the already installed TEST schema, before deploying the updated webhook.
-- The timestamps are retained as evidence, not used as a decision revision.
begin;

do $preflight$
declare
  v_source text;
begin
  if not exists (select 1 from vault.decrypted_secrets s
    where s.name = 'rentulo_project_url' and btrim(s.decrypted_secret, '/') = 'https://vspposovhdgvbeukoivh.supabase.co') then
    raise exception 'Didit Sandbox: TEST project only';
  end if;
  if not exists (select 1 from pg_class where oid = to_regclass('public.didit_verification_sessions') and relrowsecurity) then
    raise exception 'Didit Sandbox: baseline table/RLS missing';
  end if;
  select p.prosrc into v_source from pg_proc p
    where p.oid = to_regprocedure('public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text)') and not p.prosecdef;
  if md5(regexp_replace(btrim(v_source), '[[:space:]]+', ' ', 'g')) is distinct from '473933f7f406877adb7c3d1c64252548' then
    raise exception 'Didit Sandbox: installed result function differs from reviewed baseline';
  end if;
end;
$preflight$;

alter table public.didit_verification_sessions add column reconcile_token uuid;
alter table public.didit_verification_sessions add constraint didit_reconcile_token_requires_conflict
  check (reconcile_token is null or result_reason = 'event_conflict');

-- Keep a single result RPC. The optional token preserves the initial call
-- shape; only the backend can use the second phase. No new public grants.
drop function public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text);
create function public.apply_didit_test_result(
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
end;
$function$;
revoke all on function public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text,uuid) to service_role;


-- Fail the transaction if the old entry point remains or privileges changed.
do $verify$
begin
  if to_regprocedure('public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text)') is not null
     or has_table_privilege('authenticated','public.didit_verification_sessions','SELECT,INSERT,UPDATE,DELETE')
     or has_table_privilege('anon','public.didit_verification_sessions','SELECT,INSERT,UPDATE,DELETE')
     or has_function_privilege('authenticated','public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text,uuid)','EXECUTE')
     or has_function_privilege('anon','public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text,uuid)','EXECUTE')
     or not has_function_privilege('service_role','public.apply_didit_test_result(uuid,uuid,uuid,uuid,bigint,text,text,text,uuid)','EXECUTE') then
    raise exception 'Didit Sandbox: unsafe reconciliation permissions';
  end if;
end;
$verify$;
notify pgrst, 'reload schema';
commit;
