-- Rentulo / PROD ONLY / reservation owner identity guard, 2026-12-02.
-- Apply once after approved release. Do not rerun the previous Didit LIVE SQL.
-- Identical owner guard to the verified TEST patch (PR #219).
-- Preserve existing reservations, financial calculations, triggers and ACLs.
begin;
set local lock_timeout = '5s';

do $preflight$
declare v_source text;
begin
  if not exists (
    select 1 from vault.decrypted_secrets s
    where s.name = 'rentulo_project_url'
      and btrim(s.decrypted_secret, '/') = 'https://tfvgxrdjrpicgtvovehl.supabase.co'
  ) then
    raise exception 'Reservation owner gate: PROD project only';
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
$baseline$), '[[:space:]]+', ' ', 'g') then
    raise exception 'Reservation owner gate: installed function differs from reviewed PROD baseline';
  end if;
  if not exists (
    select 1 from pg_trigger t where t.tgrelid = 'public.reservations'::regclass
      and t.tgname = 'prepare_reservation_before_insert'
      and t.tgfoid = to_regprocedure('public.prepare_reservation_insert()')
      and not t.tgisinternal and t.tgenabled in ('O', 'A') and t.tgtype = 7
  ) then
    raise exception 'Reservation owner gate: existing trigger differs from reviewed PROD baseline';
  end if;
end;
$preflight$;

create or replace function public.prepare_reservation_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $function$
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

notify pgrst, 'reload schema';
commit;
