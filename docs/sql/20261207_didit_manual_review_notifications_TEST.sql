-- Rentulo TEST only. Apply once, after TEST code review. No Office PROD network delivery.
-- TEST mirrors the minimal manual-request event queue. PROD will extend its existing
-- rentulo_office_event_outbox, not create a second operational outbox or a cron.
begin;
do $guard$
begin
  if not exists (select 1 from vault.decrypted_secrets s where s.name='rentulo_project_url'
      and btrim(s.decrypted_secret,'/')='https://vspposovhdgvbeukoivh.supabase.co') then
    raise exception 'Manual review notification: TEST project only';
  end if;
  if to_regclass('public.gdpr_subject_requests') is null
      or to_regclass('public.didit_verification_sessions') is null
      or to_regprocedure('public.request_didit_test_privacy_action(uuid,text)') is null
      or to_regclass('public.rentulo_office_event_outbox') is not null then
    raise exception 'Manual review notification: missing prerequisites or outbox already exists';
  end if;
end;
$guard$;

-- TEST-only minimal mirror of the PROD outbox. No previous test requests backfilled.
create table public.rentulo_office_event_outbox (
  event_id text primary key check (event_id ~ '^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$'),
  issue_key text not null,
  event_type text not null check (event_type = 'identity_manual_review_requested'),
  state text not null check (state = 'open'),
  severity text not null check (severity = 'normal'),
  occurred_at timestamptz not null,
  reservation_number text check (reservation_number is null),
  diagnostic_code text not null check (diagnostic_code = 'DIDIT_MANUAL_REVIEW_REQUESTED'),
  created_at timestamptz not null default clock_timestamp(),
  constraint rentulo_office_manual_shape_check check (
    issue_key ~ '^didit:manual:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and event_id = issue_key || ':requested'
  )
);
alter table public.rentulo_office_event_outbox enable row level security;
revoke all on public.rentulo_office_event_outbox from public, anon, authenticated, service_role;
grant select, insert, update on public.rentulo_office_event_outbox to service_role;

-- Same email-specific lease and worker contract intended for the existing PROD outbox.
alter table public.rentulo_office_event_outbox
  add column email_status text check (email_status in ('queued','sent')),
  add column email_attempt_count integer not null default 0 check (email_attempt_count >= 0),
  add column email_next_attempt_at timestamptz,
  add column email_claim_token uuid,
  add column email_claim_expires_at timestamptz,
  add column email_sent_at timestamptz,
  add column email_last_error text check (email_last_error is null or char_length(email_last_error) <= 100),
  add constraint rentulo_office_email_lease_check check ((email_claim_token is null) = (email_claim_expires_at is null)),
  add constraint rentulo_office_manual_email_status_check check (
    (event_type = 'identity_manual_review_requested') = (email_status is not null)
  );
create index rentulo_office_manual_email_due_idx
  on public.rentulo_office_event_outbox (email_next_attempt_at, created_at)
  where email_status = 'queued';

-- Existing privacy RPC creates the GDPR request and manual session in one transaction.
-- The trigger queues only the internal case UUID and original timestamp, atomically.
create function public.capture_didit_manual_review_event()
returns trigger language plpgsql security invoker set search_path = '' as $capture$
declare v_key text;
begin
  if new.request_kind is distinct from 'other'
      or new.status is distinct from 'received'
      or new.decision_reason is distinct from 'didit_manual_review_requested' then
    return new;
  end if;
  v_key := 'didit:manual:' || new.id::text;
  insert into public.rentulo_office_event_outbox
    (event_id,issue_key,event_type,state,severity,occurred_at,reservation_number,diagnostic_code,
     email_status,email_next_attempt_at)
  values (v_key || ':requested',v_key,'identity_manual_review_requested','open','normal',
    new.received_at,null,'DIDIT_MANUAL_REVIEW_REQUESTED','queued',clock_timestamp())
  on conflict (event_id) do nothing;
  return new;
end;
$capture$;
revoke all on function public.capture_didit_manual_review_event() from public, anon, authenticated, service_role;
grant execute on function public.capture_didit_manual_review_event() to service_role;
create trigger trg_didit_manual_review_event
  after insert on public.gdpr_subject_requests
  for each row execute function public.capture_didit_manual_review_event();

create function public.claim_didit_manual_review_emails(p_limit integer default 4)
returns table(event_id text,claim_token uuid)
language plpgsql security invoker set search_path = '' as $claim$
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  return query
    with candidates as (
      select q.event_id from public.rentulo_office_event_outbox q
      where q.event_type='identity_manual_review_requested' and q.email_status='queued'
        and q.email_next_attempt_at <= clock_timestamp()
        and (q.email_claim_expires_at is null or q.email_claim_expires_at < clock_timestamp())
      order by q.created_at,q.event_id for update skip locked
      limit least(greatest(coalesce(p_limit,4),1),4)
    ), claimed as (
      update public.rentulo_office_event_outbox q
      set email_claim_token=gen_random_uuid(),email_claim_expires_at=clock_timestamp()+interval '2 minutes',
          email_attempt_count=q.email_attempt_count+1
      from candidates c where q.event_id=c.event_id
      returning q.event_id,q.email_claim_token
    ) select c.event_id,c.email_claim_token from claimed c;
end;
$claim$;
revoke all on function public.claim_didit_manual_review_emails(integer) from public, anon, authenticated, service_role;
grant execute on function public.claim_didit_manual_review_emails(integer) to service_role;

create function public.finish_didit_manual_review_email(p_event_id text,p_claim_token uuid,p_sent boolean,p_error text default null)
returns boolean language plpgsql security invoker set search_path = '' as $finish$
declare v_count integer;
begin
  if coalesce(auth.jwt()->>'role','') <> 'service_role' then
    raise exception 'Service role required' using errcode='42501';
  end if;
  if p_sent is null then raise exception 'Invalid email outcome'; end if;
  update public.rentulo_office_event_outbox q
  set email_status=case when p_sent then 'sent' else 'queued' end,
      email_next_attempt_at=case when p_sent then null else clock_timestamp()+make_interval(secs=>least(3600,60*power(2,least(greatest(q.email_attempt_count-1,0),6))::integer)) end,
      email_claim_token=null,email_claim_expires_at=null,
      email_sent_at=case when p_sent then clock_timestamp() else q.email_sent_at end,
      email_last_error=case when p_sent then null else left(coalesce(p_error,'EMAIL_UNAVAILABLE'),100) end
  where q.event_id=p_event_id and q.email_claim_token=p_claim_token
    and q.event_type='identity_manual_review_requested' and q.email_status='queued';
  get diagnostics v_count=row_count;
  return v_count=1;
end;
$finish$;
revoke all on function public.finish_didit_manual_review_email(text,uuid,boolean,text) from public, anon, authenticated, service_role;
grant execute on function public.finish_didit_manual_review_email(text,uuid,boolean,text) to service_role;
commit;
