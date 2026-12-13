-- Read-only verification after coordinated TEST application.
-- No customer identities, no bookings, no Stripe calls.
select
  count(*) filter (where fee_payer='owner') as legacy_reservations,
  count(*) filter (where fee_payer='renter') as renter_fee_reservations,
  count(*) filter (where total_price is distinct from platform_fee_amount + owner_payout
    or (fee_payer='owner' and total_price is distinct from days::bigint*price_per_day)
    or (fee_payer='renter' and (owner_payout is distinct from days::bigint*price_per_day
       or total_price is distinct from days::bigint*price_per_day+platform_fee_amount))) as invalid_reservations
from public.reservations;
select count(*) filter (where e.fee_payer is distinct from r.fee_payer
    or e.amount_total <> e.platform_fee_amount+e.owner_payout
    or (e.fee_payer='owner' and e.amount_total<>e.additional_days::bigint*e.price_per_day)
    or (e.fee_payer='renter' and (e.owner_payout<>e.additional_days::bigint*e.price_per_day
        or e.amount_total<>e.additional_days::bigint*e.price_per_day+e.platform_fee_amount))) as invalid_extensions
from public.reservation_extensions e join public.reservations r on r.id=e.reservation_id;
select p.proname, position('fee_payer' in p.prosrc)>0 as fee_payer_present
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('prepare_reservation_insert','protect_reservation_immutable_fields','request_reservation_extension');
