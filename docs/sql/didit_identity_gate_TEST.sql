-- Rentulo / BOD 4.4 / TEST ONLY. Run the entire script in TEST SQL Editor.
-- No new tables, policies, functions or triggers. Keep existing ownership/RLS,
-- numbering, financial, moderation, cancellation and lifecycle logic intact.
-- A fresh verified profile AND trusted Didit evidence are required for new
-- active offers, draft/hidden -> active, and new reservations.
-- Existing active offers and existing reservations are not modified by rollout.
-- Stop rather than overwrite any function whose body differs from the review.
begin;

do $preflight$
declare v_source text;
begin
  if not exists (select 1 from vault.decrypted_secrets s
    where s.name = 'rentulo_project_url' and btrim(s.decrypted_secret, '/') = 'https://vspposovhdgvbeukoivh.supabase.co') then
    raise exception 'Didit identity gate: TEST project only';
  end if;
  if to_regclass('public.didit_verification_sessions') is null then
    raise exception 'Didit identity gate: trusted session evidence is missing';
  end if;
  select p.prosrc into v_source from pg_proc p
    where p.oid = to_regprocedure('public.protect_offer_system_fields()') and p.prosecdef;
  if regexp_replace(btrim(v_source), '[[:space:]]+', ' ', 'g') is distinct from
     regexp_replace(btrim($baseline$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.owner_id := auth.uid();
    end if;

    new.created_at := now();
    new.updated_at := now();

    return new;
  end if;

  if new.id is distinct from old.id
     or new.owner_id is distinct from old.owner_id
     or new.created_at is distinct from old.created_at
  then
    raise exception 'Protected offer fields cannot be changed';
  end if;

  new.updated_at := now();

  return new;
end;
$baseline$), '[[:space:]]+', ' ', 'g')
     or not exists (
       select 1 from pg_trigger t where t.tgrelid = 'public.offers'::regclass
         and t.tgname = 'protect_offer_system_fields_trigger' and t.tgfoid = to_regprocedure('public.protect_offer_system_fields()')
         and t.tgenabled = 'O' and t.tgtype = 23
     ) then
    raise exception 'Didit identity gate: protect_offer_system_fields differs from reviewed TEST baseline';
  end if;
  select p.prosrc into v_source from pg_proc p
    where p.oid = to_regprocedure('public.prepare_reservation_insert()') and p.prosecdef;
  if regexp_replace(btrim(v_source), '[[:space:]]+', ' ', 'g') is distinct from
     regexp_replace(btrim($baseline$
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
  where id = v_offer.owner_id;

  select *
  into v_renter_profile
  from public.profiles
  where id = auth.uid();

  if not found then
    raise exception 'Renter profile does not exist';
  end if;

  new.owner_id := v_offer.owner_id;
  new.renter_id := auth.uid();

  new.days := greatest(1, new.end_date - new.start_date);
  new.total_days := new.days;
  new.date_from := new.start_date;
  new.date_to := new.end_date;

  new.price_per_day := v_offer.price_per_day;
  new.total_price := new.days * new.price_per_day;
  new.platform_fee_percent := 10;
  new.platform_fee_amount := greatest(
    round(new.total_price * new.platform_fee_percent / 100.0)::integer,
    70
  );
  new.owner_payout :=
    new.total_price - new.platform_fee_amount;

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
$baseline$), '[[:space:]]+', ' ', 'g')
     or not exists (
       select 1 from pg_trigger t where t.tgrelid = 'public.reservations'::regclass
         and t.tgname = 'prepare_reservation_before_insert' and t.tgfoid = to_regprocedure('public.prepare_reservation_insert()')
         and t.tgenabled = 'O' and t.tgtype = 7
     ) then
    raise exception 'Didit identity gate: prepare_reservation_insert differs from reviewed TEST baseline';
  end if;
  select p.prosrc into v_source from pg_proc p
    where p.oid = to_regprocedure('public.protect_profile_update()') and p.prosecdef;
  if regexp_replace(btrim(v_source), '[[:space:]]+', ' ', 'g') is distinct from
     regexp_replace(btrim($baseline$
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
$baseline$), '[[:space:]]+', ' ', 'g')
     or not exists (
       select 1 from pg_trigger t where t.tgrelid = 'public.profiles'::regclass
         and t.tgname = 'protect_profile_before_update' and t.tgfoid = to_regprocedure('public.protect_profile_update()')
         and t.tgenabled = 'O' and t.tgtype = 23
     ) then
    raise exception 'Didit identity gate: protect_profile_update differs from reviewed TEST baseline';
  end if;
end;
$preflight$;

CREATE OR REPLACE FUNCTION public.protect_offer_system_fields()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.owner_id := auth.uid();
    end if;

    new.created_at := now();
    new.updated_at := now();

  else
    if new.id is distinct from old.id
       or new.owner_id is distinct from old.owner_id
       or new.created_at is distinct from old.created_at
    then
      raise exception 'Protected offer fields cannot be changed';
    end if;
    new.updated_at := now();
  end if;

  if new.status = 'active' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    perform 1 from public.profiles p
      where p.id = new.owner_id and p.account_status = 'active' and p.is_verified is true
      for share;
    if not found or not exists (
      select 1 from public.didit_verification_sessions s
      where s.user_id = new.owner_id and s.provider_status = 'Approved'
        and s.result_reason = 'eligible' and s.verified_at is not null
    ) then
      raise exception using errcode = '42501', message = 'RENTULO_IDENTITY_VERIFICATION_REQUIRED';
    end if;
  end if;

  return new;
end;
$function$;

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
  where id = v_offer.owner_id;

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
  new.total_price := new.days * new.price_per_day;
  new.platform_fee_percent := 10;
  new.platform_fee_amount := greatest(
    round(new.total_price * new.platform_fee_percent / 100.0)::integer,
    70
  );
  new.owner_payout :=
    new.total_price - new.platform_fee_amount;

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

-- Do not expand EXECUTE grants. CREATE OR REPLACE preserves the existing ACL.
notify pgrst, 'reload schema';
commit;
