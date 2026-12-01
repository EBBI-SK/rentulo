-- Rentulo TEST only. Apply after didit_identity_gate_TEST.sql.
-- Extend existing offer guard; protect Stripe fields on profile INSERT as well.
-- Publication uses recent server-confirmed payout readiness, not a browser flag.
-- No changes to existing active listings, reservations, payments, ACLs or policies.
begin;

do $preflight$
declare v_source text;
begin
  if not exists (select 1 from vault.decrypted_secrets s
    where s.name = 'rentulo_project_url' and btrim(s.decrypted_secret, '/') = 'https://vspposovhdgvbeukoivh.supabase.co') then
    raise exception 'Didit payout gate: TEST project only';
  end if;
  if to_regclass('public.didit_verification_sessions') is null then
    raise exception 'Didit payout gate: trusted session evidence is missing';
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
$baseline$), '[[:space:]]+', ' ', 'g')
     or not exists (
       select 1 from pg_trigger t where t.tgrelid = 'public.offers'::regclass
         and t.tgname = 'protect_offer_system_fields_trigger' and t.tgfoid = to_regprocedure('public.protect_offer_system_fields()')
         and t.tgenabled = 'O' and t.tgtype = 23
     ) then
    raise exception 'Didit payout gate: protect_offer_system_fields differs from reviewed TEST baseline';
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
    raise exception 'Didit payout gate: protect_profile_update differs from reviewed TEST baseline';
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
    -- Use the trusted Stripe status synchronized by get-connect-status.
    if not exists (
      select 1 from public.profiles p where p.id = new.owner_id
        and p.stripe_connected_account_id is not null
        and btrim(p.stripe_connected_account_id) <> ''
        and p.stripe_connect_status = 'ready'
        and p.stripe_connect_details_submitted is true
        and p.stripe_connect_transfers_enabled is true
        and p.stripe_connect_updated_at >= now() - interval '15 minutes'
        and p.stripe_connect_updated_at <= now() + interval '1 minute'
    ) then
      raise exception using errcode = '42501', message = 'RENTULO_PAYOUT_SETUP_REQUIRED';
    end if;
  end if;

  return new;
end;
$function$;

CREATE OR REPLACE FUNCTION public.protect_profile_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
  if tg_op = 'INSERT' then
    if new.is_verified is distinct from false then
      raise exception 'New profiles must be unverified';
    end if;
    -- An authenticated user may insert their own profile, but never invent a
    -- Stripe account binding or a trusted payout status on that first write.
    if coalesce(auth.role(), '') <> 'service_role' and session_user <> 'postgres'
       and (new.stripe_connected_account_id is not null
         or new.stripe_connect_status is distinct from 'not_started'
         or new.stripe_connect_details_submitted is distinct from false
         or new.stripe_connect_transfers_enabled is distinct from false
         or new.stripe_connect_updated_at is not null) then
      raise exception using errcode = '42501', message = 'Stripe Connect profile fields can only be changed by the trusted backend';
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
$function$;

-- CREATE OR REPLACE preserves the existing function ACLs.
notify pgrst, 'reload schema';
commit;
