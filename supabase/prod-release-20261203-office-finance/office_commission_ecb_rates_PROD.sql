-- Rentulo PROD, manual release script. Run before deploying office-platform-stats.
-- Only public historical reference rates are stored. No customer or payment data.
-- Confirmed PROD return: 28 Nov 2026. Previous ECB publication:
-- 27 Nov 2026 = 24.435 CZK per EUR.
-- https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/eurofxref-graph-czk.et.html
begin;
create table if not exists public.office_commission_ecb_rates (
  conversion_day date primary key,
  rate_day date not null,
  rate_scaled bigint not null,
  constraint office_commission_ecb_rate_dates check (
    conversion_day >= date '2000-01-01' and conversion_day < date '2100-01-01'
    and rate_day >= conversion_day - 7 and rate_day < conversion_day
  ),
  constraint office_commission_ecb_rate_positive check (rate_scaled between 1 and 999999999999)
);
alter table public.office_commission_ecb_rates enable row level security;
revoke all on table public.office_commission_ecb_rates from public, anon, authenticated, service_role;
comment on table public.office_commission_ecb_rates is
  'Server-only ECB CZK per EUR reference rate (scaled by 1000000), selected for a confirmed-return conversion day. No financial or personal records.';
insert into public.office_commission_ecb_rates(conversion_day, rate_day, rate_scaled)
values (date '2026-11-28', date '2026-11-27', 24435000)
on conflict (conversion_day) do nothing;
commit;

-- Verify seed and the existing payment without modifying it.
select r.status::text as reservation_status,
       (r.gdpr_finalized_at at time zone 'Europe/Prague')::date as return_day,
       p.platform_fee_amount as commission_czk,
       p.currency, p.status::text as payment_status,
       p.transfer_status, p.refund_status,
       c.rate_day, c.rate_scaled::numeric / 1000000 as ecb_czk_per_eur,
       round(p.platform_fee_amount::numeric * 1000000 / c.rate_scaled, 2) as commission_eur
from public.reservations r
join public.payments p on p.reservation_id=r.id
left join public.office_commission_ecb_rates c
  on c.conversion_day=(r.gdpr_finalized_at at time zone 'Europe/Prague')::date
where r.status::text='returned'
order by return_day;
