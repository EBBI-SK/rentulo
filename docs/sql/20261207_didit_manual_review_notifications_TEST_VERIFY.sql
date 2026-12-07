-- TEST only, after the manual-review notification SQL and before deploying the worker.
-- Synthetic temporary source; the event, claims and acknowledgements are rolled back.
-- Never creates a real GDPR request, user, verification, Office case or email.
begin;
do $guard$
begin
  if not exists (select 1 from vault.decrypted_secrets s where s.name='rentulo_project_url'
      and btrim(s.decrypted_secret,'/')='https://vspposovhdgvbeukoivh.supabase.co') then
    raise exception 'TEST project only';
  end if;
  if to_regclass('public.rentulo_office_event_outbox') is null then
    raise exception 'Apply TEST notification SQL first';
  end if;
end;
$guard$;
lock table public.rentulo_office_event_outbox in share row exclusive mode;
do $guard$
begin
  if exists(select 1 from public.rentulo_office_event_outbox where email_status='queued') then
    raise exception 'Run synthetic verification before real queued requests exist';
  end if;
  if has_table_privilege('anon','public.rentulo_office_event_outbox','SELECT')
     or has_table_privilege('authenticated','public.rentulo_office_event_outbox','SELECT')
     or has_function_privilege('anon','public.claim_didit_manual_review_emails(integer)','EXECUTE')
     or has_function_privilege('authenticated','public.claim_didit_manual_review_emails(integer)','EXECUTE') then
    raise exception 'Unexpected client permission';
  end if;
end;
$guard$;
create temporary table didit_manual_review_test_source(
  id uuid,request_kind text,status text,decision_reason text,received_at timestamptz
) on commit drop;
create trigger didit_manual_review_test_trigger after insert on didit_manual_review_test_source
  for each row execute function public.capture_didit_manual_review_event();
grant insert on didit_manual_review_test_source to service_role;
set local role service_role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
do $test$
declare
  v_id uuid := gen_random_uuid();
  v_time timestamptz := clock_timestamp();
  v_event text := 'didit:manual:'||v_id::text||':requested';
  v_token uuid;
  v_retry_token uuid;
begin
  insert into pg_temp.didit_manual_review_test_source values
    (v_id,'other','received','didit_manual_review_requested',v_time),
    (v_id,'other','received','didit_manual_review_requested',v_time),
    (gen_random_uuid(),'erasure','received','didit_biometric_withdrawal',v_time);
  if (select count(*) from public.rentulo_office_event_outbox where email_status='queued')<>1
    or not exists(select 1 from public.rentulo_office_event_outbox where event_id=v_event
        and occurred_at=v_time and diagnostic_code='DIDIT_MANUAL_REVIEW_REQUESTED' and reservation_number is null) then
    raise exception 'Capture, payload or deduplication failed';
  end if;
  select x.claim_token into strict v_token from public.claim_didit_manual_review_emails(4) x where x.event_id=v_event;
  if v_token is null or exists(select 1 from public.claim_didit_manual_review_emails(4)) then
    raise exception 'Exclusive claim failed';
  end if;
  if public.finish_didit_manual_review_email(v_event,gen_random_uuid(),true,null) then
    raise exception 'Unrelated lease accepted';
  end if;
  if not public.finish_didit_manual_review_email(v_event,v_token,false,'TEST_RETRY') then
    raise exception 'Retry acknowledgement failed';
  end if;
  if not exists(select 1 from public.rentulo_office_event_outbox where event_id=v_event
      and email_status='queued' and email_attempt_count=1 and email_claim_token is null
      and email_next_attempt_at>clock_timestamp() and email_last_error='TEST_RETRY') then
    raise exception 'Retry state incorrect';
  end if;
  update public.rentulo_office_event_outbox set email_next_attempt_at=clock_timestamp() where event_id=v_event;
  select x.claim_token into strict v_retry_token from public.claim_didit_manual_review_emails(4) x where x.event_id=v_event;
  if v_retry_token is null or v_retry_token=v_token or not public.finish_didit_manual_review_email(v_event,v_retry_token,true,null) then
    raise exception 'Successful retry acknowledgement failed';
  end if;
  if not exists(select 1 from public.rentulo_office_event_outbox where event_id=v_event
      and email_status='sent' and email_attempt_count=2 and email_sent_at is not null
      and email_claim_token is null and email_next_attempt_at is null and email_last_error is null)
      or exists(select 1 from public.claim_didit_manual_review_emails(4)) then
    raise exception 'Sent state or repeat suppression failed';
  end if;
end;
$test$;
reset role;
select 'PASS' as manual_review_notification_test;
rollback;
