-- RENTULO TEST ONLY - renter-paid service fee, database draft.
-- Do not apply until web, payment checks and release review are synchronized.
-- Existing rows retain owner-paid model. No data rewrite or status change.
begin;
set local lock_timeout = '5s';
do $guard$
begin
  if not exists (select 1 from vault.decrypted_secrets s
    where s.name='rentulo_project_url'
      and btrim(s.decrypted_secret,'/')='https://vspposovhdgvbeukoivh.supabase.co') then
    raise exception 'Renter fee: TEST project only';
  end if;
  if md5(btrim(replace(pg_get_functiondef('public.prepare_reservation_insert()'::regprocedure), chr(13) || chr(10), chr(10)), E'\n\r ')) is distinct from '1aff60a46da4edaf14726c1f1a5f9859' then
    raise exception 'Unexpected definition: public.prepare_reservation_insert()';
  end if;
  if md5(btrim(replace(pg_get_functiondef('public.protect_reservation_immutable_fields()'::regprocedure), chr(13) || chr(10), chr(10)), E'\n\r ')) is distinct from '504bbe12e7fd59f1cc75b24efde67ce9' then
    raise exception 'Unexpected definition: public.protect_reservation_immutable_fields()';
  end if;
  if md5(btrim(replace(pg_get_functiondef('public.request_reservation_extension(uuid,date)'::regprocedure), chr(13) || chr(10), chr(10)), E'\n\r ')) is distinct from '501552197a82bffcd3ae3d75e9c695be' then
    raise exception 'Unexpected definition: public.request_reservation_extension(uuid,date)';
  end if;
end;
$guard$;

alter table public.reservations
  add column fee_payer text not null default 'owner',
  add constraint reservations_fee_payer_check check (fee_payer in ('owner','renter')),
  add constraint reservations_id_fee_payer_key unique (id,fee_payer),
  drop constraint reservations_total_price_consistency_check,
  add constraint reservations_total_price_consistency_check check (
    case when fee_payer='renter' then
      total_price is not distinct from (days::bigint * price_per_day + platform_fee_amount)
      and owner_payout is not distinct from (days::bigint * price_per_day)
    else total_price is not distinct from (days::bigint * price_per_day) end
  );

alter table public.reservation_extensions
  add column fee_payer text not null default 'owner',
  add constraint reservation_extensions_fee_payer_check check (fee_payer in ('owner','renter')),
  add constraint reservation_extensions_fee_payer_fk foreign key (reservation_id,fee_payer)
    references public.reservations(id,fee_payer),
  drop constraint reservation_extensions_check3,
  add constraint reservation_extensions_check3 check (
    case when fee_payer='renter' then
      amount_total = additional_days::bigint * price_per_day + platform_fee_amount
      and owner_payout = additional_days::bigint * price_per_day
    else amount_total = additional_days::bigint * price_per_day end
  );

CREATE OR REPLACE FUNCTION public.prepare_reservation_insert()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_offer public.offers%rowtype;
  v_owner_profile public.profiles%rowtype;
  v_renter_profile public.profiles%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Authenticated user is required';
  end if;

  select *
  into v_offer
  from public.offers
  where id = new.offer_id;

  if not found then
    raise exception 'Offer does not exist';
  end if;

  if v_offer.status <> 'active' then
    raise exception 'Offer is not active';
  end if;

  if v_offer.owner_id = auth.uid() then
    raise exception 'Owner cannot reserve own offer';
  end if;

  if new.start_date is null
     or new.end_date is null
     or new.end_date <= new.start_date then
    raise exception 'Invalid reservation dates';
  end if;

  if new.pickup_time is null then
    raise exception 'Pickup time is required';
  end if;

  perform pg_advisory_xact_lock(hashtext(new.offer_id::text));

  -- Exact local pickup/return instants plus the mandatory two-hour buffer.
  -- This check runs AFTER the offer-scoped advisory lock, so two concurrent
  -- bookings cannot both pass while the other transaction is uncommitted.
  if public.has_offer_reservation_time_conflict(
    new.offer_id, new.start_date, new.end_date, new.pickup_time
  ) then
    raise exception
      'Selected reservation dates overlap an existing reservation';
  end if;

  select *
  into v_owner_profile
  from public.profiles
  where id = v_offer.owner_id
  for share;

  if not found
     or v_owner_profile.account_status is distinct from 'active'
     or v_owner_profile.is_verified is distinct from true
     or not exists (
       select 1 from public.didit_verification_sessions s
       where s.user_id = v_owner_profile.id and s.provider_status = 'Approved'
         and s.result_reason = 'eligible' and s.verified_at is not null
     ) then
    raise exception using errcode = '42501', message = 'RENTULO_OWNER_IDENTITY_VERIFICATION_REQUIRED';
  end if;

  select *
  into v_renter_profile
  from public.profiles
  where id = auth.uid()
  for share;

  if not found then
    raise exception 'Renter profile does not exist';
  end if;

  if v_renter_profile.account_status is distinct from 'active'
     or v_renter_profile.is_verified is distinct from true
     or not exists (
       select 1 from public.didit_verification_sessions s
       where s.user_id = v_renter_profile.id and s.provider_status = 'Approved'
         and s.result_reason = 'eligible' and s.verified_at is not null
     ) then
    raise exception using errcode = '42501', message = 'RENTULO_IDENTITY_VERIFICATION_REQUIRED';
  end if;

  new.owner_id := v_offer.owner_id;
  new.renter_id := auth.uid();

  new.days := greatest(1, new.end_date - new.start_date);
  new.total_days := new.days;
  new.date_from := new.start_date;
  new.date_to := new.end_date;

  new.price_per_day := v_offer.price_per_day;
  new.fee_payer := 'renter';
  new.owner_payout := new.days * new.price_per_day;
  new.platform_fee_percent := 10;
  new.platform_fee_amount := greatest(
    round(new.owner_payout * new.platform_fee_percent / 100.0)::integer,
    70
  );
  new.total_price := new.owner_payout + new.platform_fee_amount;

  new.offer_name := v_offer.name;
  new.category := v_offer.category;
  new.city := v_offer.city;

  new.renter_name :=
    coalesce(nullif(v_renter_profile.full_name, ''), 'Nájemce');

  new.renter_email :=
    coalesce(v_renter_profile.email, '');

  new.renter_phone :=
    coalesce(v_renter_profile.phone, '');

  new.owner_name :=
    coalesce(nullif(v_owner_profile.full_name, ''), 'Majitel');

  new.owner_phone :=
    coalesce(v_owner_profile.phone, '');

  new.pickup_phone :=
    coalesce(
      nullif(v_offer.pickup_phone, ''),
      v_owner_profile.phone,
      ''
    );

  new.pickup_street :=
    coalesce(
      nullif(v_offer.pickup_street, ''),
      v_owner_profile.street,
      ''
    );

  new.pickup_city :=
    coalesce(
      nullif(v_offer.pickup_city, ''),
      v_offer.city,
      ''
    );

  new.pickup_postal_code :=
    coalesce(
      nullif(v_offer.pickup_postal_code, ''),
      v_owner_profile.postal_code,
      ''
    );

  new.pickup_note :=
    coalesce(v_offer.pickup_note, '');

  new.status := 'pending'::public.reservation_status;
  new.contact_visible := false;
  new.contact_visible_after_payment := false;
  new.paid_at := null;
  new.payment_provider_status := null;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_reservation_immutable_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_payment_update_authorized boolean;
  v_gdpr_contact_scrub_authorized boolean;
  v_owner_contact_scrub_authorized boolean;
  v_extension_change_authorized boolean;
BEGIN
  v_payment_update_authorized := coalesce((
    old.status = 'approved'
    AND new.status = 'paid'
    AND (
      current_setting('app.test_payment_authorized', true) = 'on'
      OR current_setting('app.payment_update_authorized', true) = 'on'
      OR (
        coalesce(auth.role(), '') = 'service_role'
        AND current_setting('app.stripe_payment_authorized', true) = 'on'
      )
    )
  ), false);

  v_gdpr_contact_scrub_authorized := (
    (coalesce(auth.role(), '') = 'service_role' OR session_user = 'postgres')
    AND coalesce(current_setting('app.gdpr_reservation_scrub_authorized', true), '') = 'on'
    AND coalesce(current_setting('app.gdpr_reservation_scrub_renter_id', true), '') = old.renter_id::text
    AND new.status IS NOT DISTINCT FROM old.status
    AND old.status::text IN ('cancelled', 'expired', 'rejected')
    AND new.renter_name IS NOT DISTINCT FROM ''
    AND new.renter_email IS NOT DISTINCT FROM ''
    AND new.renter_phone IS NOT DISTINCT FROM ''
    AND EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = old.renter_id AND p.account_status = 'deactivated'
    )
    AND EXISTS (
      SELECT 1 FROM public.gdpr_reservation_contact_cleanup_gate g
      WHERE g.singleton = true AND g.is_enabled = true
        AND g.approved_at IS NOT NULL
        AND length(btrim(coalesce(g.approval_reference, ''))) >= 8
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.payments pay WHERE pay.reservation_id = old.id
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.reservation_cancellations c
      WHERE c.reservation_id = old.id AND c.cancellation_kind = 'paid_refund'
    )
    AND NOT EXISTS (
      SELECT 1 FROM public.reservation_return_incidents i
      WHERE i.reservation_id = old.id
    )
    AND NOT public.gdpr_has_reservation_legal_hold(old.id)
  );

  -- Narrowly scrub operational owner/pickup snapshots. Owner name and all
  -- financial / booking fields stay immutable as contractual evidence.
  v_owner_contact_scrub_authorized := (
    (coalesce(auth.role(), '') = 'service_role' OR session_user='postgres')
    AND coalesce(current_setting('app.gdpr_owner_contact_scrub_authorized',true),'')='on'
    AND coalesce(current_setting('app.gdpr_owner_contact_scrub_reservation_id',true),'')=old.id::text
    AND new.status IS NOT DISTINCT FROM old.status
    AND new.owner_phone IS NOT DISTINCT FROM ''
    AND new.pickup_phone IS NOT DISTINCT FROM ''
    AND new.pickup_street IS NOT DISTINCT FROM ''
    AND new.pickup_postal_code IS NOT DISTINCT FROM ''
    AND new.pickup_full_address IS NOT DISTINCT FROM ''
    AND new.pickup_note IS NOT DISTINCT FROM ''
    AND new.pickup_latitude IS NULL AND new.pickup_longitude IS NULL
    AND (CASE
      WHEN old.status::text IN ('cancelled','rejected') THEN old.gdpr_closed_at
      WHEN old.status::text='expired' THEN old.expired_at
      WHEN old.status::text IN ('returned','no_show') THEN old.gdpr_finalized_at
      ELSE NULL::timestamptz END) <= now()-interval '90 days'
    AND NOT public.gdpr_has_reservation_legal_hold(old.id)
    AND NOT EXISTS (SELECT 1 FROM public.reservation_return_incidents i WHERE i.reservation_id=old.id)
    AND NOT EXISTS (SELECT 1 FROM public.reservation_cancellations c
      WHERE c.reservation_id=old.id AND c.cancellation_kind='paid_refund')
    AND NOT EXISTS (SELECT 1 FROM public.owner_cancellation_debts debt
      JOIN public.reservation_cancellations c ON c.id=debt.cancellation_id
      WHERE c.reservation_id=old.id AND debt.status='open')
    AND (
      (old.status::text IN ('cancelled','rejected','expired')
       AND NOT EXISTS (SELECT 1 FROM public.payments p WHERE p.reservation_id=old.id))
      OR
      (old.status::text IN ('returned','no_show')
       AND EXISTS (SELECT 1 FROM public.payments p WHERE p.reservation_id=old.id
         AND p.status='paid' AND p.transfer_status='succeeded'
         AND p.refund_status='not_requested')
       AND NOT EXISTS (SELECT 1 FROM public.payments p WHERE p.reservation_id=old.id
         AND (p.status<>'paid' OR p.transfer_status<>'succeeded'
              OR p.refund_status<>'not_requested')))
    )
    AND EXISTS (SELECT 1 FROM public.gdpr_reservation_owner_contact_cleanup_gate g
      WHERE g.singleton=true AND g.is_enabled=true AND g.approved_at IS NOT NULL
        AND char_length(btrim(coalesce(g.approval_reference,'')))>=12)
  );

  -- The webhook may extend ONLY date fields using an authenticated paid
  -- extension; original contract pricing and all financial snapshots are fixed.
  v_extension_change_authorized := (
    auth.role() = 'service_role'
    AND current_setting('app.reservation_extension_authorized', true) = 'on'
    AND old.status::text = 'picked_up'
    AND new.status IS NOT DISTINCT FROM old.status
    AND EXISTS (
      SELECT 1 FROM public.reservation_extensions e
      WHERE e.id::text = current_setting('app.reservation_extension_id',true)
        AND e.reservation_id = old.id AND e.status = 'approved'
        AND e.previous_end_date = old.end_date
        AND e.new_end_date = new.end_date
        AND e.new_end_date = new.date_to
        AND new.days IS NOT DISTINCT FROM old.days
        AND new.total_days IS NOT DISTINCT FROM old.total_days
    )
  );

  IF new.id IS DISTINCT FROM old.id
     OR new.offer_id IS DISTINCT FROM old.offer_id
     OR new.owner_id IS DISTINCT FROM old.owner_id
     OR new.renter_id IS DISTINCT FROM old.renter_id
     OR new.start_date IS DISTINCT FROM old.start_date
     OR (new.end_date IS DISTINCT FROM old.end_date
       AND NOT v_extension_change_authorized)
     OR new.pickup_time IS DISTINCT FROM old.pickup_time
     OR new.date_from IS DISTINCT FROM old.date_from
     OR (new.date_to IS DISTINCT FROM old.date_to
       AND NOT v_extension_change_authorized)
     OR (new.days IS DISTINCT FROM old.days
       AND NOT v_extension_change_authorized)
     OR new.price_per_day IS DISTINCT FROM old.price_per_day
     OR new.fee_payer IS DISTINCT FROM old.fee_payer
     OR new.total_price IS DISTINCT FROM old.total_price
     OR new.platform_fee_percent IS DISTINCT FROM old.platform_fee_percent
     OR new.platform_fee_amount IS DISTINCT FROM old.platform_fee_amount
     OR new.owner_payout IS DISTINCT FROM old.owner_payout
     OR new.created_at IS DISTINCT FROM old.created_at
     OR new.offer_name IS DISTINCT FROM old.offer_name
     OR new.category IS DISTINCT FROM old.category
     OR new.city IS DISTINCT FROM old.city
     OR (new.total_days IS DISTINCT FROM old.total_days
       AND NOT v_extension_change_authorized)
     OR (
       new.renter_name IS DISTINCT FROM old.renter_name
       AND NOT v_gdpr_contact_scrub_authorized
     )
     OR (
       new.renter_email IS DISTINCT FROM old.renter_email
       AND NOT v_gdpr_contact_scrub_authorized
     )
     OR (
       new.renter_phone IS DISTINCT FROM old.renter_phone
       AND NOT v_gdpr_contact_scrub_authorized
     )
     OR new.owner_name IS DISTINCT FROM old.owner_name
     OR (new.owner_phone IS DISTINCT FROM old.owner_phone AND NOT v_owner_contact_scrub_authorized)
     OR (new.pickup_phone IS DISTINCT FROM old.pickup_phone AND NOT v_owner_contact_scrub_authorized)
     OR (new.pickup_street IS DISTINCT FROM old.pickup_street AND NOT v_owner_contact_scrub_authorized)
     OR new.pickup_city IS DISTINCT FROM old.pickup_city
     OR (new.pickup_postal_code IS DISTINCT FROM old.pickup_postal_code AND NOT v_owner_contact_scrub_authorized)
     OR (new.pickup_full_address IS DISTINCT FROM old.pickup_full_address AND NOT v_owner_contact_scrub_authorized)
     OR (new.pickup_note IS DISTINCT FROM old.pickup_note AND NOT v_owner_contact_scrub_authorized)
     OR (new.pickup_latitude IS DISTINCT FROM old.pickup_latitude AND NOT v_owner_contact_scrub_authorized)
     OR (new.pickup_longitude IS DISTINCT FROM old.pickup_longitude AND NOT v_owner_contact_scrub_authorized)
     OR (
       NOT v_payment_update_authorized
       AND (
         new.paid_at IS DISTINCT FROM old.paid_at
         OR new.payment_provider_status IS DISTINCT FROM old.payment_provider_status
       )
     )
  THEN
    RAISE EXCEPTION 'Immutable reservation fields cannot be changed';
  END IF;
  RETURN new;
END;
$function$;

CREATE OR REPLACE FUNCTION public.request_reservation_extension(p_reservation_id uuid, p_new_end_date date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  v_r public.reservations%rowtype;
  v_base public.payments%rowtype;
  v_extra_total bigint;
  v_extra_payable bigint;
  v_extra_payout bigint;
  v_extra_fee bigint;
  v_existing_total bigint;
  v_existing_fee bigint;
  v_target_fee bigint;
  v_days integer;
  v_current_return timestamptz;
  v_id uuid;
begin
  if auth.uid() is null or p_reservation_id is null or p_new_end_date is null then
    raise exception 'Authentication and dates required';
  end if;
  select * into v_r from public.reservations where id = p_reservation_id;
  if not found or v_r.renter_id <> auth.uid() or v_r.status::text <> 'picked_up' then
    raise exception 'Only the renter may extend a handed-over reservation';
  end if;
  perform pg_advisory_xact_lock(hashtext(v_r.offer_id::text));
  select * into v_r from public.reservations where id = p_reservation_id for update;
  v_current_return := (v_r.end_date + v_r.pickup_time) at time zone 'Europe/Prague';
  if v_r.status::text <> 'picked_up' or v_current_return <= clock_timestamp() + interval '45 minutes' then
    raise exception 'Reservation is too close to return or already closed';
  end if;
  if p_new_end_date <= v_r.end_date then
    raise exception 'New return date must be later';
  end if;
  -- An old unapproved/unpaid request may expire, but never expire an
  -- ambiguous Stripe attempt merely by a local clock.
  update public.reservation_extensions
    set status='expired', updated_at=clock_timestamp()
  where reservation_id=p_reservation_id and status in ('pending','approved')
    and checkout_started_at is null
    and (case when status='pending' then approval_deadline_at else payment_deadline_at end) <= clock_timestamp();
  if exists (select 1 from public.reservation_extensions e
    where e.reservation_id = p_reservation_id and e.status in ('pending','approved')) then
    raise exception 'There is already an open extension request';
  end if;
  select * into v_base from public.payments p
  where p.reservation_id=p_reservation_id and p.status='paid'
    and p.provider='stripe' and p.refund_status='not_requested';
  if not found or v_base.stripe_payment_intent_status <> 'succeeded'
    or v_base.stripe_charge_id is null then
    raise exception 'Original Stripe payment is not eligible';
  end if;
  if exists (select 1 from public.reservation_dispute_settlements d
    where d.reservation_id=p_reservation_id and d.settlement_route='renter_full_refund') then
    raise exception 'Unresolved financial dispute prevents extension';
  end if;
  if public.reservation_extension_has_conflict(p_reservation_id,p_new_end_date) then
    raise exception 'Selected new return date conflicts with another reservation';
  end if;
  v_days := p_new_end_date-v_r.end_date;
  v_extra_total := v_days::bigint * v_r.price_per_day::bigint;
  -- Stripe supports at most eight digits in minor currency units; CZK uses
  -- 100 haléřů, so amount_total cannot exceed 999999 CZK.
  if v_extra_total <= 0 or v_extra_total > 999999 then
    raise exception 'Invalid amount of the extension';
  end if;
  select coalesce(sum(case when v_r.fee_payer='renter' then e.owner_payout else e.amount_total end),0),coalesce(sum(e.platform_fee_amount),0)
    into v_existing_total,v_existing_fee from public.reservation_extensions e
    where e.reservation_id=p_reservation_id and e.status='paid';
  -- Minimum 70 CZK is for the WHOLE reservation, only once. Historical fee
  -- snapshots remain unchanged, even if created before the minimum changed.
  v_target_fee := greatest(
    round((v_r.days::numeric * v_r.price_per_day + v_existing_total + v_extra_total)
      * v_r.platform_fee_percent::numeric / 100)::bigint, 70
  );
  v_extra_fee := greatest(0,v_target_fee-(v_r.platform_fee_amount+v_existing_fee));
  if v_r.fee_payer = 'renter' then
    v_extra_payable := v_extra_total + v_extra_fee;
    v_extra_payout := v_extra_total;
  else
    if v_extra_fee > v_extra_total then
      raise exception 'Extension would exceed the payable amount';
    end if;
    v_extra_payable := v_extra_total;
    v_extra_payout := v_extra_total - v_extra_fee;
  end if;
  if v_extra_payable > 999999 then
    raise exception 'Invalid amount of the extension';
  end if;
  insert into public.reservation_extensions (
    reservation_id,offer_id,renter_id,owner_id,previous_end_date,new_end_date,
    additional_days,price_per_day,amount_total,platform_fee_amount,owner_payout,fee_payer,
    approval_deadline_at
  ) values (
    v_r.id,v_r.offer_id,v_r.renter_id,v_r.owner_id,v_r.end_date,p_new_end_date,
    v_days,v_r.price_per_day,v_extra_payable::integer,v_extra_fee::integer,
    v_extra_payout::integer,v_r.fee_payer,
    least(clock_timestamp() + interval '24 hours',v_current_return)
  ) returning id into v_id;
  insert into public.notifications(user_id,type,title,message,related_reservation_id,related_offer_id)
  values(v_r.owner_id,'reservation_extension_requested','Žádost o prodloužení pronájmu',
    'Nájemce žádá o prodloužení pronájmu do ' || to_char(p_new_end_date,'DD.MM.YYYY') || '.',v_r.id,v_r.offer_id);
  return v_id;
end;
$function$;

-- Keep old defaults for historical compatibility. The trusted INSERT trigger
-- overwrites the new reservation model, and the extension RPC sets it explicitly.
-- Existing split checks remain in force.
commit;
