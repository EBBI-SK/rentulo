-- TEST ONLY. Extend the existing activity guards; no new permanent triggers or tables.
-- Existing reservations with owner-paid fees retain the original approval rules.
-- New requests: renter must accept; new approvals: both parties must accept.
-- No acceptance is created by these guards. Returns, payments, cancellations,
-- extensions and existing offer deletion retain their existing rules.
BEGIN;
SET LOCAL lock_timeout = '5s';
DO $preflight$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets
    WHERE name = 'rentulo_project_url'
      AND btrim(decrypted_secret, '/') = 'https://vspposovhdgvbeukoivh.supabase.co'
  ) THEN RAISE EXCEPTION 'TEST project required; PROD forbidden'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'public.platform_offer_activity_guard()'::regprocedure
    AND prosecdef AND md5(btrim(replace(prosrc, chr(13)||chr(10), chr(10)), E'\n\r ')) = 'ea24698fddd7de6e52bc90798fdcc145')
  OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'public.platform_reservation_activity_guard()'::regprocedure
    AND prosecdef AND md5(btrim(replace(prosrc, chr(13)||chr(10), chr(10)), E'\n\r ')) = 'af4e1672f758b8090dfee5a516e0e81a')
  THEN RAISE EXCEPTION 'Unexpected activity guard definition; stop and inspect'; END IF;
  IF (SELECT count(*) FROM pg_trigger t
    JOIN (VALUES
      ('public.offers'::regclass, 'trg_platform_offer_activity_guard', 'public.platform_offer_activity_guard()'::regprocedure, 23),
      ('public.reservations'::regclass, 'trg_platform_reservation_activity_insert', 'public.platform_reservation_activity_guard()'::regprocedure, 7),
      ('public.reservations'::regclass, 'trg_platform_reservation_activity_approve', 'public.platform_reservation_activity_guard()'::regprocedure, 19)
    ) AS e(relid, name, funcid, trigger_type)
    ON t.tgrelid=e.relid AND t.tgname=e.name AND t.tgfoid=e.funcid AND t.tgtype=e.trigger_type
    WHERE NOT t.tgisinternal AND t.tgenabled IN ('O','A')) <> 3
  THEN RAISE EXCEPTION 'Unexpected activity triggers'; END IF;
  IF to_regprocedure('public.rentulo_terms_status()') IS NULL
     OR to_regprocedure('public.rentulo_accept_terms(text,text,text,boolean)') IS NULL
     OR NOT EXISTS (SELECT 1 FROM pg_class WHERE oid='public.gdpr_terms_acceptances'::regclass AND relrowsecurity)
     OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='public.prepare_reservation_insert()'::regprocedure
         AND position('new.fee_payer := ''renter'';' IN lower(prosrc)) > 0
         AND position('new.renter_id := auth.uid();' IN lower(prosrc)) > 0)
     OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid='public.protect_reservation_immutable_fields()'::regprocedure
         AND position('new.fee_payer is distinct from old.fee_payer' IN lower(prosrc)) > 0)
     OR NOT EXISTS (SELECT 1 FROM pg_attribute WHERE attrelid='public.reservations'::regclass AND attname='fee_payer' AND attnotnull AND NOT attisdropped)
  THEN RAISE EXCEPTION 'Terms acceptance or immutable renter-fee contract missing'; END IF;
END;
$preflight$;

CREATE OR REPLACE FUNCTION public.platform_offer_activity_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE v_is_blocked boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF EXISTS (
      SELECT 1 FROM public.platform_user_blocks b
      WHERE b.user_id = NEW.owner_id AND b.is_blocked
    ) THEN
      RAISE EXCEPTION 'RENTULO_USER_RESTRICTED' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.gdpr_terms_acceptances a
      WHERE a.user_id = NEW.owner_id
        AND a.terms_version = '1.1' AND a.privacy_version = '1.0'
    ) THEN
      RAISE EXCEPTION 'RENTULO_TERMS_ACCEPTANCE_REQUIRED' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.platform_offer_moderation m
    WHERE m.offer_id = OLD.id AND m.is_hidden
  ) AND NOT (
    -- Soft deletion and GDPR account-deactivation anonymization must work.
    -- They can never reactivate the moderated listing.
    NEW.status = 'deleted'::public.offer_status
    OR (session_user = 'postgres'
      AND char_length(btrim(coalesce(
        current_setting('rentulo.platform_admin_reason', true), ''))) >= 12)
  ) THEN
    RAISE EXCEPTION 'RENTULO_OFFER_MODERATED' USING ERRCODE = '42501';
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.platform_user_blocks b
    WHERE b.user_id = NEW.owner_id AND b.is_blocked
  ) INTO v_is_blocked;
  IF v_is_blocked AND NEW.status = 'active'
     AND (OLD.status IS DISTINCT FROM NEW.status
       OR NEW.name IS DISTINCT FROM OLD.name
       OR NEW.description IS DISTINCT FROM OLD.description
       OR NEW.price_per_day IS DISTINCT FROM OLD.price_per_day) THEN
    RAISE EXCEPTION 'RENTULO_USER_RESTRICTED' USING ERRCODE = '42501';
  END IF;
  -- Publishing an existing inactive offer is a new marketplace action.
  IF NEW.status = 'active' AND OLD.status IS DISTINCT FROM NEW.status THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.gdpr_terms_acceptances a
      WHERE a.user_id = NEW.owner_id
        AND a.terms_version = '1.1' AND a.privacy_version = '1.0'
    ) THEN
      RAISE EXCEPTION 'RENTULO_TERMS_ACCEPTANCE_REQUIRED' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.platform_reservation_activity_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF EXISTS (
      SELECT 1 FROM public.platform_user_blocks b
      WHERE b.user_id IN (NEW.renter_id, NEW.owner_id) AND b.is_blocked
    ) THEN
      RAISE EXCEPTION 'RENTULO_USER_RESTRICTED' USING ERRCODE = '42501';
    END IF;
    IF NOT EXISTS (
      SELECT 1 FROM public.gdpr_terms_acceptances a
      WHERE a.user_id = NEW.renter_id
        AND a.terms_version = '1.1' AND a.privacy_version = '1.0'
    ) THEN
      RAISE EXCEPTION 'RENTULO_TERMS_ACCEPTANCE_REQUIRED' USING ERRCODE = '42501';
    END IF;
  ELSIF OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'approved' THEN
    IF EXISTS (
      SELECT 1 FROM public.platform_user_blocks b
      WHERE b.user_id IN (NEW.renter_id, NEW.owner_id) AND b.is_blocked
    ) THEN
      RAISE EXCEPTION 'RENTULO_USER_RESTRICTED' USING ERRCODE = '42501';
    END IF;
    -- The immutable fee_payer preserves the pre-1.1 reservation contract.
    -- All new reservations are assigned renter by prepare_reservation_insert.
    IF OLD.fee_payer = 'renter' THEN
      IF NOT EXISTS (
        SELECT 1 FROM public.gdpr_terms_acceptances a
        WHERE a.user_id = NEW.owner_id
          AND a.terms_version = '1.1' AND a.privacy_version = '1.0'
      ) THEN
        RAISE EXCEPTION 'RENTULO_TERMS_ACCEPTANCE_REQUIRED' USING ERRCODE = '42501';
      END IF;
      IF NOT EXISTS (
        SELECT 1 FROM public.gdpr_terms_acceptances a
        WHERE a.user_id = NEW.renter_id
          AND a.terms_version = '1.1' AND a.privacy_version = '1.0'
      ) THEN
        RAISE EXCEPTION 'RENTULO_TERMS_ACCEPTANCE_REQUIRED' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DO $verify$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'public.platform_offer_activity_guard()'::regprocedure
    AND prosecdef AND md5(btrim(replace(prosrc, chr(13)||chr(10), chr(10)), E'\n\r ')) = 'dd207bad0af222f79099e5a3396ba52f')
  OR NOT EXISTS (SELECT 1 FROM pg_proc WHERE oid = 'public.platform_reservation_activity_guard()'::regprocedure
    AND prosecdef AND md5(btrim(replace(prosrc, chr(13)||chr(10), chr(10)), E'\n\r ')) = '678d73e191a5fc6f4e81f1b9242dd3b9')
  THEN RAISE EXCEPTION 'Unexpected activity guard definition; stop and inspect'; END IF;
  IF (SELECT count(*) FROM pg_trigger t
    JOIN (VALUES
      ('public.offers'::regclass, 'trg_platform_offer_activity_guard', 'public.platform_offer_activity_guard()'::regprocedure, 23),
      ('public.reservations'::regclass, 'trg_platform_reservation_activity_insert', 'public.platform_reservation_activity_guard()'::regprocedure, 7),
      ('public.reservations'::regclass, 'trg_platform_reservation_activity_approve', 'public.platform_reservation_activity_guard()'::regprocedure, 19)
    ) AS e(relid, name, funcid, trigger_type)
    ON t.tgrelid=e.relid AND t.tgname=e.name AND t.tgfoid=e.funcid AND t.tgtype=e.trigger_type
    WHERE NOT t.tgisinternal AND t.tgenabled IN ('O','A')) <> 3
  THEN RAISE EXCEPTION 'Unexpected activity triggers'; END IF;
END;
$verify$;
COMMIT;
