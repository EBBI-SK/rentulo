-- RENTULO TEST ONLY: one-time delivery test for R-000056.
-- Run after the notification fix. No payment or reservation status changes.
-- Reuses the existing idempotent email queue; never sends an extra SMS.
begin;
set local lock_timeout = '5s';
do $test$
declare
  r public.reservations%rowtype;
begin
  if not exists (select 1 from vault.decrypted_secrets s
    where s.name = 'rentulo_project_url'
      and btrim(s.decrypted_secret, '/') = 'https://vspposovhdgvbeukoivh.supabase.co') then
    raise exception 'Payment confirmation: TEST project only';
  end if;
  if not exists (
    select 1 from pg_proc p
    where p.oid = 'public.queue_reservation_transition_notifications()'::regprocedure
      and p.prosecdef
      and md5(btrim(replace(p.prosrc, chr(13)||chr(10), chr(10)), E'\n\r ')) = '0ec18c99d556aa0e9288d0b7f89079c1'
  ) then raise exception 'Install the paid email fix first'; end if;
  select * into strict r from public.reservations
  where reservation_number = 'R-000056' for update;
  if r.status <> 'paid' or r.fee_payer <> 'renter'
     or r.owner_id is null or r.renter_id is null or r.owner_id = r.renter_id
     or r.total_price is distinct from 520
     or r.platform_fee_amount is distinct from 70
     or r.owner_payout is distinct from 450 then
    raise exception 'Unexpected test reservation snapshot';
  end if;
  if not exists (
    select 1 from public.payments p
    where p.reservation_id = r.id and p.payer_id = r.renter_id
      and p.owner_id = r.owner_id and p.status = 'paid' and p.provider = 'stripe'
      and p.paid_at is not null
      and p.amount_total = 520 and p.platform_fee_amount = 70 and p.owner_payout = 450
  ) then raise exception 'Verified Stripe payment evidence not found'; end if;
  if not exists (
    select 1 from public.reservation_email_deliveries e
    where e.reservation_id = r.id and e.event_type = 'paid'
      and e.recipient_id = r.owner_id and e.status = 'sent' and e.sent_at is not null
  ) then raise exception 'Existing owner confirmation evidence missing'; end if;
  if not exists (
    select 1 from public.reservation_email_deliveries e
    where e.reservation_id = r.id and e.event_type = 'paid'
      and e.recipient_id = r.renter_id
  ) then
    perform public.queue_reservation_notification(r.id, 'paid', r.renter_id, false);
  end if;
  if not exists (
    select 1 from public.reservation_notification_deliveries n
    where n.reservation_id = r.id and n.event_type = 'paid'
      and n.recipient_id = r.renter_id and n.channel = 'email'
  ) then raise exception 'Renter email was not queued'; end if;
end;
$test$;
commit;

-- Run this read-only query again later to verify delivery.
with parties as (
  select r.id as reservation_id, p.role, p.recipient_id
  from public.reservations r
  cross join lateral (values ('owner',r.owner_id),('renter',r.renter_id)) p(role,recipient_id)
  where r.reservation_number = 'R-000056'
)
select p.role, n.status as queue_status, e.status as email_status, e.sent_at
from parties p
left join public.reservation_notification_deliveries n
  on n.reservation_id = p.reservation_id and n.recipient_id = p.recipient_id
  and n.event_type = 'paid' and n.channel = 'email'
left join public.reservation_email_deliveries e
  on e.reservation_id = p.reservation_id and e.recipient_id = p.recipient_id
  and e.event_type = 'paid'
order by p.role;
