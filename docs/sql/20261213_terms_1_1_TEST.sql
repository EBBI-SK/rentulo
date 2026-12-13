-- DRAFT TEST ONLY: apply with coordinated fee-model rollout, after review.
-- Keep all old acceptance rows. Privacy remains 1.0.
BEGIN;

DO $preflight$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM vault.decrypted_secrets s
    WHERE s.name = 'rentulo_project_url'
      AND btrim(s.decrypted_secret, '/') = 'https://vspposovhdgvbeukoivh.supabase.co'
  ) THEN
    RAISE EXCEPTION 'BOD9 legal-version draft is TEST-only; PROD forbidden';
  END IF;

  IF to_regclass('auth.users') IS NULL
     OR to_regclass('public.gdpr_terms_acceptances') IS NULL
     OR to_regprocedure('public.gdpr_capture_signup_terms()') IS NULL
     OR NOT EXISTS (
       SELECT 1 FROM pg_trigger t
       WHERE t.tgrelid = 'auth.users'::regclass
         AND t.tgname = 'trg_gdpr_capture_signup_terms'
         AND t.tgenabled = 'O'
     ) THEN
    RAISE EXCEPTION 'Expected signup acceptance registry or trigger is unavailable';
  END IF;

  -- Do not overwrite any unexpected live change to the signup contract.
  IF NOT EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = 'public.gdpr_capture_signup_terms()'::regprocedure
      AND p.prosecdef
      AND md5(btrim(replace(p.prosrc, chr(13) || chr(10), chr(10)), E'\n\r ')) = 'bbdf7dea436b31e66198d142f1894ca5'
  ) THEN
    RAISE EXCEPTION 'Unexpected existing signup contract; inspect before continuing';
  END IF;
END;
$preflight$;

-- Update only the server-side version contract for NEW signups.
-- The server, not browser-provided metadata, decides which version is recorded.
-- Previous 1.0-test-2026-10-20 audit entries remain unchanged.
CREATE OR REPLACE FUNCTION public.gdpr_capture_signup_terms()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_lang text;
BEGIN
  IF NEW.raw_user_meta_data ->> 'terms_business_accepted' IS DISTINCT FROM 'true'
     OR NEW.raw_user_meta_data ->> 'terms_privacy_accepted' IS DISTINCT FROM 'true'
     OR NEW.raw_user_meta_data ->> 'private_individual_confirmed' IS DISTINCT FROM 'true'
  THEN
    RETURN NEW;
  END IF;

  IF NEW.raw_user_meta_data ->> 'terms_version' IS DISTINCT FROM '1.1'
     OR NEW.raw_user_meta_data ->> 'privacy_notice_version' IS DISTINCT FROM '1.0'
  THEN
    RAISE EXCEPTION 'Signup legal-document version mismatch; reload the registration page';
  END IF;

  v_lang := lower(coalesce(NEW.raw_user_meta_data ->> 'terms_language', 'cs'));
  IF v_lang NOT IN ('cs','sk','en','de','pl') THEN
    v_lang := 'cs';
  END IF;

  INSERT INTO public.gdpr_terms_acceptances (
    user_id, terms_version, privacy_version, language, accepted_at, source
  ) VALUES (
    NEW.id, '1.1', '1.0',
    v_lang, clock_timestamp(), 'auth_signup'
  ) ON CONFLICT (user_id, terms_version, source) DO NOTHING;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.gdpr_capture_signup_terms()
  FROM PUBLIC, anon, authenticated;
COMMIT;
