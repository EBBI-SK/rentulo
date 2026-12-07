-- Rentulo PROD only. PENDING / apply once after approved PROD PR.
-- Extend the existing Office outbox; no new permanent table, cron, or customer data.
-- The original Office dispatcher may deliver queued requests immediately after COMMIT.
-- The updated PROD monitor independently sends the support email.
begin;
set local lock_timeout = '5s';
do $guard$
begin
  if not exists (select 1 from vault.decrypted_secrets s
      where s.name='rentulo_prod_release_target' and s.decrypted_secret='tfvgxrdjrpicgtvovehl')
    or not exists (select 1 from vault.decrypted_secrets s
      where s.name='rentulo_project_url' and btrim(s.decrypted_secret,'/')='https://tfvgxrdjrpicgtvovehl.supabase.co') then
    raise exception 'Manual review notification: PROD project only';
  end if;
  if to_regclass('public.gdpr_subject_requests') is null
      or to_regclass('public.didit_verification_sessions') is null
      or to_regclass('public.profiles') is null
      or to_regclass('public.rentulo_office_event_outbox') is null
      or to_regprocedure('public.request_didit_live_privacy_action(uuid,text)') is null
      or to_regprocedure('public.claim_rentulo_office_event_deliveries(integer)') is null
      or to_regprocedure('public.finish_rentulo_office_event_delivery(text,uuid,text,text)') is null
      or to_regprocedure('public.capture_didit_manual_review_event()') is not null
      or to_regprocedure('public.claim_didit_manual_review_emails(integer)') is not null
      or to_regprocedure('public.finish_didit_manual_review_email(text,uuid,boolean,text)') is not null then
    raise exception 'Manual review notification: missing prerequisites or already applied';
  end if;
  if not (select relrowsecurity from pg_catalog.pg_class where oid='public.rentulo_office_event_outbox'::regclass)
     or has_table_privilege('anon','public.rentulo_office_event_outbox','SELECT,INSERT,UPDATE,DELETE')
     or has_table_privilege('authenticated','public.rentulo_office_event_outbox','SELECT,INSERT,UPDATE,DELETE')
     or not has_table_privilege('service_role','public.rentulo_office_event_outbox','SELECT')
     or not has_table_privilege('service_role','public.rentulo_office_event_outbox','INSERT')
     or not has_table_privilege('service_role','public.rentulo_office_event_outbox','UPDATE') then
    raise exception 'Manual review notification: unexpected outbox permissions';
  end if;
end;
$guard$;

-- Prevent new source requests from being missed during the schema/backfill transaction.
lock table public.gdpr_subject_requests in share row exclusive mode;

-- Retain the complete existing allowed-type expression, adding just one new type.
-- Fail closed if the reviewed named constraint is absent or unexpected.
do $extend$
declare v_old text;
begin
  select pg_catalog.pg_get_expr(c.conbin,c.conrelid) into v_old
  from pg_catalog.pg_constraint c
  where c.conrelid='public.rentulo_office_event_outbox'::regclass
    and c.conname='rentulo_office_event_outbox_event_type_check'
    and c.contype='c' and c.convalidated;
  if v_old is null or strpos(v_old,'event_type')=0
    or strpos(v_old,'return_not_received')=0 or strpos(v_old,'platform_incident')=0
    or strpos(v_old,'owner_transfer_failure')=0 or strpos(v_old,'refund_failure')=0
    or strpos(v_old,'notification_delivery_failure')=0 or strpos(v_old,'notification_worker_failure')=0
    or strpos(v_old,'identity_manual_review_requested')>0 then
    raise exception 'Manual review notification: unexpected event type constraint';
  end if;
  alter table public.rentulo_office_event_outbox drop constraint rentulo_office_event_outbox_event_type_check;
  execute format('alter table public.rentulo_office_event_outbox add constraint rentulo_office_event_outbox_event_type_check check ((%s) or event_type = %L)',
    v_old,'identity_manual_review_requested');
end;
$extend$;
alter table public.rentulo_office_event_outbox
  add constraint rentulo_office_manual_shape_check check (
    event_type <> 'identity_manual_review_requested' or (
      issue_key ~ '^didit:manual:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      and event_id = issue_key || ':requested'
      and state = 'open' and severity = 'normal'
      and reservation_number is null
      and diagnostic_code is not distinct from 'DIDIT_MANUAL_REVIEW_REQUESTED'
    )
  );

-- Independent email delivery fields; the original Office lease is unchanged.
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

-- Backfill only current, unfinished manual reviews of active unverified profiles.
-- The original case ID/timestamp is preserved; no GDPR or profile row is changed.
-- This also recovers the request received on 5 December if still pending.
insert into public.rentulo_office_event_outbox
  (event_id,issue_key,event_type,state,severity,occurred_at,reservation_number,diagnostic_code,
   email_status,email_next_attempt_at)
select 'didit:manual:'||r.id::text||':requested','didit:manual:'||r.id::text,
  'identity_manual_review_requested','open','normal',r.received_at,null,
  'DIDIT_MANUAL_REVIEW_REQUESTED','queued',clock_timestamp()
from public.gdpr_subject_requests r
join public.didit_verification_sessions s on s.manual_case_id=r.id and s.user_id=r.subject_user_id
join public.profiles p on p.id=s.user_id
where r.request_kind='other' and r.decision_reason='didit_manual_review_requested'
  and r.status in ('received','verifying','in_progress')
  and s.verification_method='manual' and s.provider_status='In Review'
  and p.account_status='active' and p.is_verified is false
on conflict (event_id) do nothing;
commit;
